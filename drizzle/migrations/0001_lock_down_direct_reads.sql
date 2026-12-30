DROP POLICY "Anyone can view profiles" ON public.profiles;
CREATE POLICY "Users view own profile" ON public.profiles FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

DROP POLICY "Anyone can view participants" ON public.event_participants;
CREATE POLICY "Users view own participation" ON public.event_participants FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

DROP POLICY "Anyone can view catches" ON public.catches;
CREATE POLICY "Users view own catches" ON public.catches FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

DROP POLICY "Anyone can view baitcoin" ON public.baitcoin_ledger;
CREATE POLICY "Users view own baitcoin" ON public.baitcoin_ledger FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

REVOKE SELECT ON public.profiles, public.event_participants, public.catches, public.baitcoin_ledger FROM anon;

DROP POLICY "Anyone can view catch photos" ON storage.objects;
CREATE POLICY "Users view own photos" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'catch-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);