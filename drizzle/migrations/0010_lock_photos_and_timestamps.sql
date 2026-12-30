DROP POLICY IF EXISTS "Users replace own photos" ON storage.objects;

CREATE OR REPLACE FUNCTION public.stamp_created_now()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.created_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER stamp_catch_created BEFORE INSERT ON public.catches
  FOR EACH ROW EXECUTE FUNCTION public.stamp_created_now();
CREATE TRIGGER stamp_report_created BEFORE INSERT ON public.reports
  FOR EACH ROW EXECUTE FUNCTION public.stamp_created_now();

CREATE OR REPLACE FUNCTION public.stamp_host_rules_now()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.created_at := now();
  IF NEW.host_rules_accepted_at IS NOT NULL THEN
    NEW.host_rules_accepted_at := now();
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER stamp_event_created BEFORE INSERT ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.stamp_host_rules_now();

CREATE OR REPLACE FUNCTION public.keep_created_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.created_at := OLD.created_at;
  RETURN NEW;
END;
$$;

CREATE TRIGGER keep_catch_created BEFORE UPDATE ON public.catches
  FOR EACH ROW EXECUTE FUNCTION public.keep_created_at();
CREATE TRIGGER keep_report_created BEFORE UPDATE ON public.reports
  FOR EACH ROW EXECUTE FUNCTION public.keep_created_at();

REVOKE EXECUTE ON FUNCTION public.stamp_created_now() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.stamp_host_rules_now() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.keep_created_at() FROM public, anon, authenticated;