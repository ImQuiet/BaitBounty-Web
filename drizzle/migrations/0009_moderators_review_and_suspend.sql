-- 3 creator, 2 admin, 1 moderator, 0 everyone else. Internal: callable only from the functions below.
CREATE FUNCTION public.account_rank(p_user_id uuid) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT COALESCE(MAX(CASE WHEN r.is_creator AND r.role = 'admin' THEN 3 WHEN r.role = 'admin' THEN 2 WHEN r.role = 'moderator' THEN 1 ELSE 0 END), 0)
  FROM public.user_roles r WHERE r.user_id = p_user_id
$$;

-- The caller's own rank; 0 while suspended or signed out.
CREATE FUNCTION public.my_staff_rank() RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN 0
    WHEN EXISTS (SELECT 1 FROM public.bans b WHERE b.user_id = auth.uid() AND (b.ends_at IS NULL OR b.ends_at > now())) THEN 0
    ELSE public.account_rank(auth.uid()) END
$$;

-- Raises unless the caller may act on the target: staff only, never on themselves, only on a lower rank.
-- With p_new_rank, also checks a role change: admins and the creator only, and only to a rank below their own.
CREATE FUNCTION public.staff_guard(p_target uuid, p_new_rank integer DEFAULT NULL) RETURNS integer
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  v_rank integer := public.my_staff_rank();
BEGIN
  IF v_rank < 1 THEN
    RAISE EXCEPTION 'Only admins and moderators can do this' USING ERRCODE = '42501';
  END IF;
  IF p_target = auth.uid() THEN
    RAISE EXCEPTION 'You cannot change your own account here' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = p_target) THEN
    RAISE EXCEPTION 'Account not found' USING ERRCODE = 'P0002';
  END IF;
  IF public.account_rank(p_target) >= v_rank THEN
    RAISE EXCEPTION 'You cannot change an account of the same or a higher rank' USING ERRCODE = '42501';
  END IF;
  IF p_new_rank IS NOT NULL AND (v_rank < 2 OR p_new_rank >= v_rank) THEN
    RAISE EXCEPTION 'You cannot give this role' USING ERRCODE = '42501';
  END IF;
  RETURN v_rank;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_role(p_user_id uuid, p_role text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF p_role NOT IN ('user', 'moderator', 'admin') THEN
    RAISE EXCEPTION 'Unknown role';
  END IF;
  PERFORM public.staff_guard(p_user_id, CASE p_role WHEN 'admin' THEN 2 WHEN 'moderator' THEN 1 ELSE 0 END);
  DELETE FROM public.user_roles r WHERE r.user_id = p_user_id AND r.role IN ('admin', 'moderator') AND NOT r.is_creator;
  IF p_role <> 'user' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (p_user_id, p_role::public.app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_suspend(p_user_id uuid, p_duration text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  v_end timestamptz;
BEGIN
  IF p_duration NOT IN ('24h', '1w', '1m', '2m', '1y', 'permanent') THEN
    RAISE EXCEPTION 'Unknown duration';
  END IF;
  PERFORM public.staff_guard(p_user_id);
  v_end := CASE p_duration
    WHEN '24h' THEN now() + interval '24 hours'
    WHEN '1w' THEN now() + interval '7 days'
    WHEN '1m' THEN now() + interval '1 month'
    WHEN '2m' THEN now() + interval '2 months'
    WHEN '1y' THEN now() + interval '1 year'
    ELSE NULL END;
  INSERT INTO public.bans (user_id, ends_at, duration, reason, created_by)
  VALUES (p_user_id, v_end, p_duration, 'Suspended by staff', auth.uid());
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_lift_suspension(p_user_id uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  v_count integer;
BEGIN
  PERFORM public.staff_guard(p_user_id);
  UPDATE public.bans b SET ends_at = now()
  WHERE b.user_id = p_user_id AND (b.ends_at IS NULL OR b.ends_at > now());
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

DROP FUNCTION public.admin_guard(uuid);

CREATE OR REPLACE FUNCTION public.decide_report(p_report_id uuid, p_target text, p_duration text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_rank integer := public.my_staff_rank();
  v_catch uuid;
  v_angler uuid;
  v_host uuid;
  v_status text;
  v_end timestamptz;
  v_count integer := 0;
BEGIN
  IF v_uid IS NULL OR v_rank < 1 THEN
    RAISE EXCEPTION 'Only admins and moderators can decide reports' USING ERRCODE = '42501';
  END IF;
  IF p_target NOT IN ('host', 'angler', 'both', 'none') THEN
    RAISE EXCEPTION 'Unknown target';
  END IF;
  IF p_target <> 'none' AND p_duration NOT IN ('24h', '1w', '1m', '2m', '1y', 'permanent') THEN
    RAISE EXCEPTION 'Unknown duration';
  END IF;
  SELECT r.catch_id, r.reported_user_id, r.host_id, r.status INTO v_catch, v_angler, v_host, v_status
  FROM public.reports r WHERE r.id = p_report_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Report not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_status <> 'open' THEN
    RETURN 0;
  END IF;
  IF p_target <> 'none' THEN
    -- Staff may only punish accounts of a lower rank, and never themselves.
    IF p_target IN ('angler', 'both') AND v_angler IS NOT NULL
       AND (v_angler = v_uid OR public.account_rank(v_angler) >= v_rank) THEN
      RAISE EXCEPTION 'You cannot suspend this angler; ask someone of a higher rank' USING ERRCODE = '42501';
    END IF;
    IF p_target IN ('host', 'both') AND v_host IS NOT NULL
       AND (v_host = v_uid OR public.account_rank(v_host) >= v_rank) THEN
      RAISE EXCEPTION 'You cannot suspend this host; ask someone of a higher rank' USING ERRCODE = '42501';
    END IF;
    v_end := CASE p_duration
      WHEN '24h' THEN now() + interval '24 hours'
      WHEN '1w' THEN now() + interval '7 days'
      WHEN '1m' THEN now() + interval '1 month'
      WHEN '2m' THEN now() + interval '2 months'
      WHEN '1y' THEN now() + interval '1 year'
      ELSE NULL END;
    IF p_target IN ('angler', 'both') AND v_angler IS NOT NULL THEN
      INSERT INTO public.bans (user_id, ends_at, duration, reason, report_id, created_by)
      VALUES (v_angler, v_end, p_duration, 'Posted a fake catch', p_report_id, v_uid);
      v_count := v_count + 1;
    END IF;
    IF p_target IN ('host', 'both') AND v_host IS NOT NULL AND NOT (p_target = 'both' AND v_host = v_angler) THEN
      INSERT INTO public.bans (user_id, ends_at, duration, reason, report_id, created_by)
      VALUES (v_host, v_end, p_duration, 'Approved a fake catch', p_report_id, v_uid);
      v_count := v_count + 1;
    END IF;
    IF v_catch IS NOT NULL THEN
      UPDATE public.catches c SET status = 'rejected', reviewed_at = now(), reviewed_by = v_uid
      WHERE c.id = v_catch AND EXISTS (SELECT 1 FROM public.events e WHERE e.id = c.event_id AND e.settled_at IS NULL);
    END IF;
  END IF;
  UPDATE public.reports r
  SET status = CASE WHEN p_target = 'none' THEN 'dismissed' ELSE 'banned' END,
      decision = CASE WHEN p_target = 'none' THEN 'none' ELSE p_target || ':' || p_duration END,
      decided_at = now(), decided_by = v_uid
  WHERE r.status = 'open' AND (r.id = p_report_id OR (v_catch IS NOT NULL AND r.catch_id = v_catch));
  RETURN v_count;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.account_rank(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.staff_guard(uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.my_staff_rank() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_staff_rank() TO authenticated;