CREATE TABLE public.badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  ranking text NOT NULL CHECK (ranking IN ('longest', 'heaviest')),
  place integer NOT NULL CHECK (place BETWEEN 1 AND 3),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, ranking, place)
);
CREATE INDEX badges_user_created_idx ON public.badges (user_id, created_at DESC);
GRANT SELECT ON public.badges TO authenticated;
GRANT ALL ON public.badges TO service_role;
ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own badges" ON public.badges FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

-- Payout: 5 Baitcoin per angler; half for the longest fish, half for the heaviest; 50/30/20 for places 1 to 3,
-- and a gold, silver or bronze sticker for each of them. An event that never reached 4 anglers pays nothing.
-- Mirrors src/lib/baitcoin.ts.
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
    INSERT INTO public.badges (user_id, event_id, ranking, place) VALUES (r.user_id, p_event_id, 'longest', r.place);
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