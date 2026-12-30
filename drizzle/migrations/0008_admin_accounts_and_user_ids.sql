ALTER TABLE public.profiles ADD COLUMN user_code text DEFAULT upper(substr(md5(gen_random_uuid()::text), 1, 8));
CREATE UNIQUE INDEX profiles_user_code_key ON public.profiles (user_code);

CREATE FUNCTION public.keep_user_code() RETURNS trigger
LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.user_code := upper(substr(md5(gen_random_uuid()::text), 1, 8));
  ELSE
    NEW.user_code := OLD.user_code;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER keep_user_code BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.keep_user_code();

ALTER TABLE public.user_roles ADD COLUMN is_creator boolean NOT NULL DEFAULT false;
UPDATE public.user_roles SET is_creator = true
WHERE user_id = '8da716bf-4f40-4e9f-aaab-ac593d94b0af' AND role = 'admin';

-- Shared guard: the caller must be an admin, may not act on themselves or on the creator,
-- and only the creator may act on another admin.
CREATE FUNCTION public.admin_guard(p_target uuid) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_creator boolean;
BEGIN
  IF v_uid IS NULL OR NOT public.has_role(v_uid, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Only admins can change accounts' USING ERRCODE = '42501';
  END IF;
  IF p_target = v_uid THEN
    RAISE EXCEPTION 'You cannot change your own account here' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = p_target) THEN
    RAISE EXCEPTION 'Account not found' USING ERRCODE = 'P0002';
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p_target AND r.is_creator) THEN
    RAISE EXCEPTION 'The creator''s account cannot be changed' USING ERRCODE = '42501';
  END IF;
  v_creator := EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = v_uid AND r.is_creator);
  IF NOT v_creator AND EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p_target AND r.role = 'admin') THEN
    RAISE EXCEPTION 'Only the creator can change an admin''s account' USING ERRCODE = '42501';
  END IF;
  RETURN v_creator;
END;
$$;

CREATE FUNCTION public.admin_set_role(p_user_id uuid, p_role text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  v_creator boolean;
BEGIN
  IF p_role NOT IN ('user', 'moderator', 'admin') THEN
    RAISE EXCEPTION 'Unknown role';
  END IF;
  v_creator := public.admin_guard(p_user_id);
  IF p_role = 'admin' AND NOT v_creator THEN
    RAISE EXCEPTION 'Only the creator can add admins' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.user_roles r WHERE r.user_id = p_user_id AND r.role IN ('admin', 'moderator') AND NOT r.is_creator;
  IF p_role <> 'user' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (p_user_id, p_role::public.app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  RETURN true;
END;
$$;

CREATE FUNCTION public.admin_suspend(p_user_id uuid, p_duration text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  v_end timestamptz;
BEGIN
  IF p_duration NOT IN ('24h', '1w', '1m', '2m', '1y', 'permanent') THEN
    RAISE EXCEPTION 'Unknown duration';
  END IF;
  PERFORM public.admin_guard(p_user_id);
  v_end := CASE p_duration
    WHEN '24h' THEN now() + interval '24 hours'
    WHEN '1w' THEN now() + interval '7 days'
    WHEN '1m' THEN now() + interval '1 month'
    WHEN '2m' THEN now() + interval '2 months'
    WHEN '1y' THEN now() + interval '1 year'
    ELSE NULL END;
  INSERT INTO public.bans (user_id, ends_at, duration, reason, created_by)
  VALUES (p_user_id, v_end, p_duration, 'Suspended by an admin', auth.uid());
  RETURN true;
END;
$$;

CREATE FUNCTION public.admin_lift_suspension(p_user_id uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  v_count integer;
BEGIN
  PERFORM public.admin_guard(p_user_id);
  UPDATE public.bans b SET ends_at = now()
  WHERE b.user_id = p_user_id AND (b.ends_at IS NULL OR b.ends_at > now());
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_guard(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.keep_user_code() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.admin_set_role(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_suspend(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_lift_suspension(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_role(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_suspend(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_lift_suspension(uuid) TO authenticated;