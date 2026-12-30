DROP POLICY "Anyone can view events" ON public.events;
CREATE POLICY "Signed-in users view events" ON public.events FOR SELECT TO authenticated USING (true);
REVOKE SELECT ON public.events FROM anon;