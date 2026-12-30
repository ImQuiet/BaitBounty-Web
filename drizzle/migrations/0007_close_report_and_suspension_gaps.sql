CREATE OR REPLACE FUNCTION public.bind_report_to_catch_owner()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_owner uuid; v_status text; v_event uuid; v_host uuid;
BEGIN
  IF NEW.catch_id IS NULL THEN RAISE EXCEPTION 'A report must identify an approved catch' USING ERRCODE = '23514'; END IF;
  SELECT c.user_id,c.status,c.event_id,e.host_id INTO v_owner,v_status,v_event,v_host FROM public.catches c JOIN public.events e ON e.id=c.event_id WHERE c.id=NEW.catch_id;
  IF v_owner IS NULL THEN RAISE EXCEPTION 'Catch not found'; END IF;
  IF v_status <> 'approved' THEN RAISE EXCEPTION 'Only approved catches can be reported'; END IF;
  NEW.reported_user_id := v_owner; NEW.host_id := v_host; NEW.event_id := v_event;
  NEW.status := 'open'; NEW.decision := ''; NEW.decided_at := NULL; NEW.decided_by := NULL;
  RETURN NEW;
END; $$;
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT _user_id = auth.uid() AND NOT EXISTS (SELECT 1 FROM public.bans b WHERE b.user_id=_user_id AND (b.ends_at IS NULL OR b.ends_at>now())) AND EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id=_user_id AND r.role=_role)
$$;
DROP POLICY "Hosts update own events" ON public.events;
CREATE POLICY "Hosts update own events" ON public.events FOR UPDATE TO authenticated USING (host_id=(SELECT auth.uid()) AND settled_at IS NULL AND NOT EXISTS (SELECT 1 FROM public.bans b WHERE b.user_id=(SELECT auth.uid()) AND (b.ends_at IS NULL OR b.ends_at>now()))) WITH CHECK (host_id=(SELECT auth.uid()) AND settled_at IS NULL AND NOT EXISTS (SELECT 1 FROM public.bans b WHERE b.user_id=(SELECT auth.uid()) AND (b.ends_at IS NULL OR b.ends_at>now())));
DROP POLICY "Hosts set event species" ON public.event_species;
CREATE POLICY "Hosts set event species" ON public.event_species FOR INSERT TO authenticated WITH CHECK (event_id IN (SELECT e.id FROM public.events e WHERE e.host_id=(SELECT auth.uid()) AND e.settled_at IS NULL) AND NOT EXISTS (SELECT 1 FROM public.bans b WHERE b.user_id=(SELECT auth.uid()) AND (b.ends_at IS NULL OR b.ends_at>now())));
DROP POLICY "Hosts remove event species" ON public.event_species;
CREATE POLICY "Hosts remove event species" ON public.event_species FOR DELETE TO authenticated USING (event_id IN (SELECT e.id FROM public.events e WHERE e.host_id=(SELECT auth.uid()) AND e.settled_at IS NULL) AND NOT EXISTS (SELECT 1 FROM public.bans b WHERE b.user_id=(SELECT auth.uid()) AND (b.ends_at IS NULL OR b.ends_at>now())));
DROP POLICY "Users create own profile" ON public.profiles;
CREATE POLICY "Users create own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (user_id=(SELECT auth.uid()) AND is_sample=false AND (avatar_path IS NULL OR starts_with(avatar_path,((SELECT auth.uid())::text || '/'))) AND NOT EXISTS (SELECT 1 FROM public.bans b WHERE b.user_id=(SELECT auth.uid()) AND (b.ends_at IS NULL OR b.ends_at>now())));
DROP POLICY "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (user_id=(SELECT auth.uid()) AND NOT EXISTS (SELECT 1 FROM public.bans b WHERE b.user_id=(SELECT auth.uid()) AND (b.ends_at IS NULL OR b.ends_at>now()))) WITH CHECK (user_id=(SELECT auth.uid()) AND is_sample=false AND (avatar_path IS NULL OR starts_with(avatar_path,((SELECT auth.uid())::text || '/'))) AND NOT EXISTS (SELECT 1 FROM public.bans b WHERE b.user_id=(SELECT auth.uid()) AND (b.ends_at IS NULL OR b.ends_at>now())));
DO $$ DECLARE definition text; BEGIN
 SELECT pg_get_functiondef('public.settle_event(uuid)'::regprocedure) INTO definition;
 IF position('BEGIN' IN definition)=0 THEN RAISE EXCEPTION 'Settlement definition not recognized'; END IF;
 definition := replace(definition, E'BEGIN\n', E'BEGIN\n  IF auth.uid() IS NULL OR EXISTS (SELECT 1 FROM public.bans b WHERE b.user_id=auth.uid() AND (b.ends_at IS NULL OR b.ends_at>now())) THEN\n    RAISE EXCEPTION ''Sign in with an active account to settle an event'' USING ERRCODE = ''42501'';\n  END IF;\n');
 EXECUTE definition;
END $$;
REVOKE EXECUTE ON FUNCTION public.settle_event(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.settle_event(uuid) TO authenticated, service_role;