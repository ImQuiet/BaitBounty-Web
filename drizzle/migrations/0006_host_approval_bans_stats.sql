-- Catch approval
ALTER TABLE public.catches ADD COLUMN status text NOT NULL DEFAULT 'pending';
ALTER TABLE public.catches ADD COLUMN reviewed_at timestamptz;
ALTER TABLE public.catches ADD COLUMN reviewed_by uuid;
UPDATE public.catches SET status = 'approved', reviewed_at = created_at WHERE status = 'pending';
ALTER TABLE public.catches ADD CONSTRAINT catches_status_check CHECK (status IN ('pending', 'approved', 'rejected'));
CREATE INDEX catches_event_status_idx ON public.catches (event_id, status);
CREATE INDEX catches_user_status_idx ON public.catches (user_id, status);

ALTER TABLE public.events ADD COLUMN host_rules_accepted_at timestamptz;

-- Roles
CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own roles" ON public.user_roles FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

INSERT INTO public.user_roles (user_id, role) VALUES ('8da716bf-4f40-4e9f-aaab-ac593d94b0af', 'admin') ON CONFLICT (user_id, role) DO NOTHING;

-- Reports: who approved the catch, and the owner's decision
ALTER TABLE public.reports ADD COLUMN host_id uuid;
ALTER TABLE public.reports ADD COLUMN event_id uuid;
ALTER TABLE public.reports ADD COLUMN status text NOT NULL DEFAULT 'open';
ALTER TABLE public.reports ADD COLUMN decision text NOT NULL DEFAULT '';
ALTER TABLE public.reports ADD COLUMN decided_at timestamptz;
ALTER TABLE public.reports ADD COLUMN decided_by uuid;
ALTER TABLE public.reports ADD CONSTRAINT reports_status_check CHECK (status IN ('open', 'banned', 'dismissed'));
CREATE UNIQUE INDEX reports_one_per_reporter_idx ON public.reports (reporter_id, catch_id) WHERE catch_id IS NOT NULL;
CREATE INDEX reports_status_idx ON public.reports (status, created_at);

CREATE OR REPLACE FUNCTION public.bind_report_to_catch_owner()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_owner uuid;
  v_status text;
  v_event uuid;
  v_host uuid;
BEGIN
  NEW.status := 'open';
  NEW.decision := '';
  NEW.decided_at := NULL;
  NEW.decided_by := NULL;
  NEW.host_id := NULL;
  NEW.event_id := NULL;
  IF NEW.catch_id IS NOT NULL THEN
    SELECT c.user_id, c.status, c.event_id, e.host_id INTO v_owner, v_status, v_event, v_host
    FROM public.catches c JOIN public.events e ON e.id = c.event_id WHERE c.id = NEW.catch_id;
    IF v_owner IS NULL THEN
      RAISE EXCEPTION 'Catch not found';
    END IF;
    IF v_status <> 'approved' THEN
      RAISE EXCEPTION 'Only approved catches can be reported';
    END IF;
    NEW.reported_user_id := v_owner;
    NEW.host_id := v_host;
    NEW.event_id := v_event;
  END IF;
  RETURN NEW;
END;
$$;

-- Bans
CREATE TABLE public.bans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  ends_at timestamptz,
  duration text NOT NULL,
  reason text NOT NULL DEFAULT '',
  report_id uuid REFERENCES public.reports(id) ON DELETE SET NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT bans_duration_check CHECK (duration IN ('24h', '1w', '1m', '2m', '1y', 'permanent'))
);
CREATE INDEX bans_user_idx ON public.bans (user_id, ends_at);
CREATE INDEX bans_report_idx ON public.bans (report_id);
GRANT SELECT ON public.bans TO authenticated;
GRANT ALL ON public.bans TO service_role;
ALTER TABLE public.bans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own bans" ON public.bans FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

-- Write rules: banned people cannot host, join or post; catches start as waiting; hosts accept the rules
DROP POLICY "Users host own events" ON public.events;
CREATE POLICY "Users host own events" ON public.events FOR INSERT TO authenticated WITH CHECK (
  host_id = (SELECT auth.uid()) AND settled_at IS NULL AND started_at IS NULL AND ends_at > starts_at
  AND host_rules_accepted_at IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM public.bans b WHERE b.user_id = (SELECT auth.uid()) AND (b.ends_at IS NULL OR b.ends_at > now()))
);

DROP POLICY "Users join running events" ON public.event_participants;
CREATE POLICY "Users join running events" ON public.event_participants FOR INSERT TO authenticated WITH CHECK (
  user_id = (SELECT auth.uid())
  AND event_id IN (SELECT events.id FROM public.events WHERE events.ends_at > now())
  AND NOT EXISTS (SELECT 1 FROM public.bans b WHERE b.user_id = (SELECT auth.uid()) AND (b.ends_at IS NULL OR b.ends_at > now()))
);

DROP POLICY "Participants post own catches" ON public.catches;
CREATE POLICY "Participants post own catches" ON public.catches FOR INSERT TO authenticated WITH CHECK (
  user_id = (SELECT auth.uid())
  AND status = 'pending' AND reviewed_at IS NULL AND reviewed_by IS NULL
  AND (photo_path IS NULL OR starts_with(photo_path, ((SELECT auth.uid())::text || '/')))
  AND (proof_path IS NULL OR starts_with(proof_path, ((SELECT auth.uid())::text || '/')))
  AND event_id IN (
    SELECT p.event_id FROM public.event_participants p JOIN public.events e ON e.id = p.event_id
    WHERE p.user_id = (SELECT auth.uid()) AND e.started_at IS NOT NULL AND e.ends_at > now() AND e.starts_at <= now()
  )
  AND NOT EXISTS (SELECT 1 FROM public.bans b WHERE b.user_id = (SELECT auth.uid()) AND (b.ends_at IS NULL OR b.ends_at > now()))
);

-- The host approves or rejects a waiting catch
CREATE OR REPLACE FUNCTION public.review_catch(p_catch_id uuid, p_approve boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_host uuid;
  v_settled timestamptz;
  v_status text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501';
  END IF;
  SELECT e.host_id, e.settled_at, c.status INTO v_host, v_settled, v_status
  FROM public.catches c JOIN public.events e ON e.id = c.event_id WHERE c.id = p_catch_id FOR UPDATE OF c;
  IF NOT FOUND OR v_host <> v_uid THEN
    RAISE EXCEPTION 'Only the host can review this catch' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM public.bans b WHERE b.user_id = v_uid AND (b.ends_at IS NULL OR b.ends_at > now())) THEN
    RAISE EXCEPTION 'Account suspended' USING ERRCODE = '42501';
  END IF;
  IF v_settled IS NOT NULL OR v_status <> 'pending' THEN
    RETURN false;
  END IF;
  UPDATE public.catches SET status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END, reviewed_at = now(), reviewed_by = v_uid
  WHERE id = p_catch_id;
  RETURN true;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.review_catch(uuid, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.review_catch(uuid, boolean) TO authenticated, service_role;

-- The owner decides a report
CREATE OR REPLACE FUNCTION public.decide_report(p_report_id uuid, p_target text, p_duration text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_catch uuid;
  v_angler uuid;
  v_host uuid;
  v_status text;
  v_end timestamptz;
  v_count integer := 0;
BEGIN
  IF v_uid IS NULL OR NOT public.has_role(v_uid, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Only the owner can decide reports' USING ERRCODE = '42501';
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
$$;
REVOKE EXECUTE ON FUNCTION public.decide_report(uuid, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.decide_report(uuid, text, text) TO authenticated, service_role;

-- Prizes: only approved catches count; wait for the host's review up to 3 days after the end
CREATE OR REPLACE FUNCTION public.settle_event(p_event_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_participants integer;
  v_started timestamptz;
  v_ends timestamptz;
  v_half integer;
  v_shares integer[] := ARRAY[50, 30, 20];
  r record;
BEGIN
  SELECT started_at, ends_at INTO v_started, v_ends FROM public.events WHERE id = p_event_id AND ends_at <= now() AND settled_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  IF v_started IS NULL THEN
    UPDATE public.events SET settled_at = now() WHERE id = p_event_id;
    RETURN true;
  END IF;
  IF v_ends > now() - interval '3 days'
     AND EXISTS (SELECT 1 FROM public.catches WHERE event_id = p_event_id AND status = 'pending') THEN
    RETURN false;
  END IF;
  SELECT count(*) INTO v_participants FROM public.event_participants WHERE event_id = p_event_id;
  v_half := (v_participants * 5) / 2;

  FOR r IN
    SELECT user_id, row_number() OVER (ORDER BY best DESC, first_at ASC) AS place
    FROM (SELECT user_id, max(length_cm) AS best, min(created_at) AS first_at FROM public.catches WHERE event_id = p_event_id AND status = 'approved' GROUP BY user_id) s
    ORDER BY best DESC, first_at ASC LIMIT 3
  LOOP
    INSERT INTO public.badges (user_id, event_id, ranking, place) VALUES (r.user_id, p_event_id, 'longest', r.place);
    IF (v_half * v_shares[r.place]) / 100 > 0 THEN
      INSERT INTO public.baitcoin_ledger (user_id, event_id, amount, reason)
      VALUES (r.user_id, p_event_id, (v_half * v_shares[r.place]) / 100, 'Longest fish, place ' || r.place);
    END IF;
  END LOOP;

  FOR r IN
    SELECT user_id, row_number() OVER (ORDER BY best DESC, first_at ASC) AS place
    FROM (SELECT user_id, max(weight_kg) AS best, min(created_at) AS first_at FROM public.catches WHERE event_id = p_event_id AND status = 'approved' GROUP BY user_id) s
    ORDER BY best DESC, first_at ASC LIMIT 3
  LOOP
    INSERT INTO public.badges (user_id, event_id, ranking, place) VALUES (r.user_id, p_event_id, 'heaviest', r.place);
    IF (v_half * v_shares[r.place]) / 100 > 0 THEN
      INSERT INTO public.baitcoin_ledger (user_id, event_id, amount, reason)
      VALUES (r.user_id, p_event_id, (v_half * v_shares[r.place]) / 100, 'Heaviest fish, place ' || r.place);
    END IF;
  END LOOP;

  UPDATE public.events SET settled_at = now() WHERE id = p_event_id;
  RETURN true;
END;
$$;

-- Leaderboards without Baitcoin
CREATE OR REPLACE FUNCTION public.angler_ranking(p_country text DEFAULT '', p_sort text DEFAULT 'wins', p_limit integer DEFAULT 50)
RETURNS TABLE(user_id uuid, display_name text, avatar_path text, country_code text, wins bigint, best_weight_kg numeric, catch_count bigint)
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT p.user_id, p.display_name, p.avatar_path, p.country_code,
         coalesce(w.n, 0)::bigint, c.best_w, coalesce(c.n, 0)::bigint
  FROM public.profiles p
  LEFT JOIN (SELECT b.user_id, count(*) AS n FROM public.badges b WHERE b.place = 1 GROUP BY b.user_id) w ON w.user_id = p.user_id
  LEFT JOIN (
    SELECT k.user_id, max(k.weight_kg) AS best_w, count(*) AS n
    FROM public.catches k WHERE k.status = 'approved' GROUP BY k.user_id
  ) c ON c.user_id = p.user_id
  WHERE (p_country = '' OR p.country_code = p_country)
    AND CASE p_sort WHEN 'wins' THEN coalesce(w.n, 0) > 0 ELSE coalesce(c.n, 0) > 0 END
  ORDER BY
    CASE p_sort WHEN 'wins' THEN coalesce(w.n, 0) WHEN 'catches' THEN coalesce(c.n, 0) ELSE 0 END DESC,
    c.best_w DESC NULLS LAST, p.user_id
  LIMIT least(greatest(p_limit, 1), 100);
$$;
REVOKE EXECUTE ON FUNCTION public.angler_ranking(text, text, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.angler_ranking(text, text, integer) TO service_role;

CREATE OR REPLACE FUNCTION public.angler_stats(p_user_id uuid)
RETURNS TABLE(catch_count bigint, total_kg numeric, tournaments bigint, saltwater bigint, freshwater bigint)
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT
    (SELECT count(*) FROM public.catches c WHERE c.user_id = p_user_id AND c.status = 'approved'),
    (SELECT coalesce(sum(c.weight_kg), 0) FROM public.catches c WHERE c.user_id = p_user_id AND c.status = 'approved'),
    (SELECT count(*) FROM public.event_participants p JOIN public.events e ON e.id = p.event_id
      WHERE p.user_id = p_user_id AND e.started_at IS NOT NULL),
    (SELECT count(*) FROM public.event_participants p JOIN public.events e ON e.id = p.event_id
      WHERE p.user_id = p_user_id AND e.started_at IS NOT NULL AND e.ends_at <= now() AND e.water = 'saltwater'),
    (SELECT count(*) FROM public.event_participants p JOIN public.events e ON e.id = p.event_id
      WHERE p.user_id = p_user_id AND e.started_at IS NOT NULL AND e.ends_at <= now() AND e.water = 'freshwater');
$$;
REVOKE EXECUTE ON FUNCTION public.angler_stats(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.angler_stats(uuid) TO service_role;

COMMENT ON FUNCTION public.angler_leaderboard(text, integer) IS 'DEPRECATED: replaced by angler_ranking, which does not expose Baitcoin';