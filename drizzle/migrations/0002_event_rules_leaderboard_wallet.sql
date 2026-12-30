ALTER TABLE public.profiles ADD COLUMN country_code text NOT NULL DEFAULT '';
ALTER TABLE public.species ADD COLUMN image_url text;
ALTER TABLE public.events
  ADD COLUMN scope text NOT NULL DEFAULT 'spot',
  ADD COLUMN country_code text NOT NULL DEFAULT '',
  ADD COLUMN region_name text NOT NULL DEFAULT '',
  ADD COLUMN water text NOT NULL DEFAULT 'any',
  ADD COLUMN duration_days integer NOT NULL DEFAULT 30,
  ADD COLUMN started_at timestamptz;

-- Backfill the new columns: events that existed before the 4-angler rule are already running.
UPDATE public.events
SET started_at = starts_at,
    duration_days = least(365, greatest(1, round(extract(epoch FROM (ends_at - starts_at)) / 86400)::integer))
WHERE started_at IS NULL;
UPDATE public.profiles SET country_code = 'PT' WHERE user_id = '00000000-0000-4000-8000-000000000001';
UPDATE public.profiles SET country_code = 'SE' WHERE user_id = '00000000-0000-4000-8000-000000000002';
UPDATE public.profiles SET country_code = 'US' WHERE user_id = '00000000-0000-4000-8000-000000000003';
UPDATE public.profiles SET country_code = 'JP' WHERE user_id = '00000000-0000-4000-8000-000000000004';
UPDATE public.events SET country_code = 'US', water = 'freshwater' WHERE id = '10000000-0000-4000-8000-000000000001';
UPDATE public.events SET country_code = 'PT', water = 'saltwater' WHERE id = '10000000-0000-4000-8000-000000000002';
UPDATE public.events SET country_code = 'SE', water = 'freshwater' WHERE id = '10000000-0000-4000-8000-000000000003';
UPDATE public.events SET country_code = 'JP' WHERE id = '10000000-0000-4000-8000-000000000004';

ALTER TABLE public.profiles ADD CONSTRAINT profiles_country_code_check CHECK (country_code ~ '^([A-Z]{2})?$');
ALTER TABLE public.events
  ADD CONSTRAINT events_scope_check CHECK (scope IN ('global', 'country', 'region', 'spot')),
  ADD CONSTRAINT events_water_check CHECK (water IN ('any', 'freshwater', 'saltwater')),
  ADD CONSTRAINT events_country_code_check CHECK (country_code ~ '^([A-Z]{2})?$'),
  ADD CONSTRAINT events_duration_days_check CHECK (duration_days BETWEEN 1 AND 365);

CREATE INDEX profiles_country_code_idx ON public.profiles (country_code);
CREATE INDEX IF NOT EXISTS baitcoin_ledger_user_created_idx ON public.baitcoin_ledger (user_id, created_at DESC);

-- An event starts the moment its 4th angler joins; its clock runs from then.
CREATE FUNCTION public.start_event_when_full()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM 1 FROM public.events WHERE id = NEW.event_id FOR UPDATE;
  UPDATE public.events e
  SET started_at = now(), starts_at = now(), ends_at = now() + make_interval(days => e.duration_days)
  WHERE e.id = NEW.event_id
    AND e.started_at IS NULL
    AND e.ends_at > now()
    AND (SELECT count(*) FROM public.event_participants p WHERE p.event_id = NEW.event_id) >= 4;
  RETURN NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.start_event_when_full() FROM public, anon, authenticated;
CREATE TRIGGER start_event_when_full AFTER INSERT ON public.event_participants
  FOR EACH ROW EXECUTE FUNCTION public.start_event_when_full();

-- Hosts may only edit the text of their event; dates, start and payout state belong to the database.
REVOKE UPDATE ON public.events FROM authenticated, anon;
GRANT UPDATE (title, description, location_name) ON public.events TO authenticated;

DROP POLICY "Users host own events" ON public.events;
CREATE POLICY "Users host own events" ON public.events FOR INSERT TO authenticated
  WITH CHECK (host_id = (select auth.uid()) AND settled_at IS NULL AND started_at IS NULL AND ends_at > starts_at);

DROP POLICY "Participants post own catches" ON public.catches;
CREATE POLICY "Participants post own catches" ON public.catches FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (select auth.uid())
    AND event_id IN (
      SELECT p.event_id FROM public.event_participants p JOIN public.events e ON e.id = p.event_id
      WHERE p.user_id = (select auth.uid()) AND e.started_at IS NOT NULL AND e.ends_at > now() AND e.starts_at <= now()
    )
  );

-- Payout: 5 Baitcoin per angler; half for the longest fish, half for the heaviest; 50/30/20 for places 1 to 3.
-- An event that never reached 4 anglers pays nothing. Mirrors src/lib/baitcoin.ts.
CREATE OR REPLACE FUNCTION public.settle_event(p_event_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_participants integer;
  v_started timestamptz;
  v_half integer;
  v_shares integer[] := ARRAY[50, 30, 20];
  r record;
BEGIN
  SELECT started_at INTO v_started FROM public.events WHERE id = p_event_id AND ends_at <= now() AND settled_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  IF v_started IS NULL THEN
    UPDATE public.events SET settled_at = now() WHERE id = p_event_id;
    RETURN true;
  END IF;
  SELECT count(*) INTO v_participants FROM public.event_participants WHERE event_id = p_event_id;
  v_half := (v_participants * 5) / 2;

  FOR r IN
    SELECT user_id, row_number() OVER (ORDER BY best DESC, first_at ASC) AS place
    FROM (SELECT user_id, max(length_cm) AS best, min(created_at) AS first_at FROM public.catches WHERE event_id = p_event_id GROUP BY user_id) s
    ORDER BY best DESC, first_at ASC LIMIT 3
  LOOP
    IF (v_half * v_shares[r.place]) / 100 > 0 THEN
      INSERT INTO public.baitcoin_ledger (user_id, event_id, amount, reason)
      VALUES (r.user_id, p_event_id, (v_half * v_shares[r.place]) / 100, 'Longest fish, place ' || r.place);
    END IF;
  END LOOP;

  FOR r IN
    SELECT user_id, row_number() OVER (ORDER BY best DESC, first_at ASC) AS place
    FROM (SELECT user_id, max(weight_kg) AS best, min(created_at) AS first_at FROM public.catches WHERE event_id = p_event_id GROUP BY user_id) s
    ORDER BY best DESC, first_at ASC LIMIT 3
  LOOP
    IF (v_half * v_shares[r.place]) / 100 > 0 THEN
      INSERT INTO public.baitcoin_ledger (user_id, event_id, amount, reason)
      VALUES (r.user_id, p_event_id, (v_half * v_shares[r.place]) / 100, 'Heaviest fish, place ' || r.place);
    END IF;
  END LOOP;

  UPDATE public.events SET settled_at = now() WHERE id = p_event_id;
  RETURN true;
END;
$$;

-- A wallet total. Runs as the caller, so a signed-in angler can only total their own Baitcoin.
CREATE FUNCTION public.baitcoin_balance(p_user_id uuid)
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT coalesce(sum(amount), 0)::bigint FROM public.baitcoin_ledger WHERE user_id = p_user_id;
$$;
REVOKE EXECUTE ON FUNCTION public.baitcoin_balance(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.baitcoin_balance(uuid) TO authenticated, service_role;

-- The public leaderboard. Only the app's server may run it; it returns just what the leaderboard shows.
CREATE FUNCTION public.angler_leaderboard(p_country text DEFAULT '', p_limit integer DEFAULT 50)
RETURNS TABLE (
  user_id uuid,
  display_name text,
  avatar_path text,
  country_code text,
  baitcoin bigint,
  best_weight_kg numeric,
  best_length_cm numeric,
  catch_count bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT p.user_id, p.display_name, p.avatar_path, p.country_code,
         coalesce(l.total, 0)::bigint, c.best_w, c.best_l, coalesce(c.n, 0)::bigint
  FROM public.profiles p
  LEFT JOIN (SELECT b.user_id, sum(b.amount) AS total FROM public.baitcoin_ledger b GROUP BY b.user_id) l ON l.user_id = p.user_id
  LEFT JOIN (
    SELECT k.user_id, max(k.weight_kg) AS best_w, max(k.length_cm) AS best_l, count(*) AS n
    FROM public.catches k GROUP BY k.user_id
  ) c ON c.user_id = p.user_id
  WHERE (p_country = '' OR p.country_code = p_country)
    AND (coalesce(l.total, 0) > 0 OR coalesce(c.n, 0) > 0)
  ORDER BY coalesce(l.total, 0) DESC, c.best_w DESC NULLS LAST, p.user_id
  LIMIT least(greatest(p_limit, 1), 100);
$$;
REVOKE EXECUTE ON FUNCTION public.angler_leaderboard(text, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.angler_leaderboard(text, integer) TO service_role;