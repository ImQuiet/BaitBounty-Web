ALTER POLICY "Users create own profile" ON public.profiles
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND is_sample = false
    AND (avatar_path IS NULL OR starts_with(avatar_path, (SELECT auth.uid())::text || '/'))
  );

ALTER POLICY "Users update own profile" ON public.profiles
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND is_sample = false
    AND (avatar_path IS NULL OR starts_with(avatar_path, (SELECT auth.uid())::text || '/'))
  );

ALTER POLICY "Participants post own catches" ON public.catches
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (photo_path IS NULL OR starts_with(photo_path, (SELECT auth.uid())::text || '/'))
    AND (proof_path IS NULL OR starts_with(proof_path, (SELECT auth.uid())::text || '/'))
    AND event_id IN (
      SELECT p.event_id
      FROM public.event_participants p
      JOIN public.events e ON e.id = p.event_id
      WHERE p.user_id = (SELECT auth.uid())
        AND e.started_at IS NOT NULL
        AND e.ends_at > now()
        AND e.starts_at <= now()
    )
  );

CREATE OR REPLACE FUNCTION public.bind_report_to_catch_owner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner uuid;
BEGIN
  IF NEW.catch_id IS NOT NULL THEN
    SELECT user_id INTO v_owner FROM public.catches WHERE id = NEW.catch_id;
    IF v_owner IS NULL THEN
      RAISE EXCEPTION 'Catch not found';
    END IF;
    NEW.reported_user_id := v_owner;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.bind_report_to_catch_owner() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS bind_report_to_catch_owner ON public.reports;
CREATE TRIGGER bind_report_to_catch_owner
  BEFORE INSERT ON public.reports
  FOR EACH ROW EXECUTE FUNCTION public.bind_report_to_catch_owner();