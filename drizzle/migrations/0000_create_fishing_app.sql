CREATE TABLE public.profiles (
  user_id uuid PRIMARY KEY,
  display_name text NOT NULL DEFAULT 'Angler',
  avatar_path text,
  about text NOT NULL DEFAULT '',
  favorite_spots text NOT NULL DEFAULT '',
  favorite_fish text NOT NULL DEFAULT '',
  equipment text NOT NULL DEFAULT '',
  sponsors text NOT NULL DEFAULT '',
  is_sample boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.species (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  common_name text NOT NULL UNIQUE,
  scientific_name text NOT NULL DEFAULT '',
  water text NOT NULL DEFAULT 'Freshwater',
  habitat text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  typical_length_cm numeric,
  typical_weight_kg numeric,
  bait_tips text NOT NULL DEFAULT ''
);

CREATE TABLE public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id uuid NOT NULL DEFAULT auth.uid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  location_name text NOT NULL DEFAULT '',
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz NOT NULL,
  any_species boolean NOT NULL DEFAULT true,
  settled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX events_host_idx ON public.events (host_id);
CREATE INDEX events_ends_idx ON public.events (ends_at);

CREATE TABLE public.event_species (
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  species_id uuid NOT NULL REFERENCES public.species(id) ON DELETE CASCADE,
  PRIMARY KEY (event_id, species_id)
);
CREATE INDEX event_species_species_idx ON public.event_species (species_id);

CREATE TABLE public.event_participants (
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, user_id)
);
CREATE INDEX event_participants_user_idx ON public.event_participants (user_id);

CREATE TABLE public.catches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  species_id uuid REFERENCES public.species(id) ON DELETE SET NULL,
  species_name text NOT NULL DEFAULT '',
  length_cm numeric NOT NULL CHECK (length_cm > 0),
  weight_kg numeric NOT NULL CHECK (weight_kg > 0),
  photo_path text,
  proof_path text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX catches_event_idx ON public.catches (event_id);
CREATE INDEX catches_user_idx ON public.catches (user_id, created_at DESC);
CREATE INDEX catches_species_idx ON public.catches (species_id);

CREATE TABLE public.baitcoin_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  event_id uuid REFERENCES public.events(id) ON DELETE SET NULL,
  amount integer NOT NULL,
  reason text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX baitcoin_ledger_user_idx ON public.baitcoin_ledger (user_id);
CREATE INDEX baitcoin_ledger_event_idx ON public.baitcoin_ledger (event_id);

CREATE TABLE public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL DEFAULT auth.uid(),
  catch_id uuid REFERENCES public.catches(id) ON DELETE SET NULL,
  reported_user_id uuid NOT NULL,
  reason text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reports_reporter_idx ON public.reports (reporter_id);
CREATE INDEX reports_catch_idx ON public.reports (catch_id);

CREATE TABLE public.blocks (
  blocker_id uuid NOT NULL DEFAULT auth.uid(),
  blocked_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id)
);

GRANT SELECT ON public.profiles, public.species, public.events, public.event_species, public.event_participants, public.catches, public.baitcoin_ledger TO anon, authenticated;
GRANT INSERT, UPDATE ON public.profiles TO authenticated;
GRANT INSERT, UPDATE ON public.events TO authenticated;
GRANT INSERT, DELETE ON public.event_species TO authenticated;
GRANT INSERT, DELETE ON public.event_participants TO authenticated;
GRANT INSERT, DELETE ON public.catches TO authenticated;
GRANT SELECT, INSERT ON public.reports TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.blocks TO authenticated;
GRANT ALL ON public.profiles, public.species, public.events, public.event_species, public.event_participants, public.catches, public.baitcoin_ledger, public.reports, public.blocks TO service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.species ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_species ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.baitcoin_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view profiles" ON public.profiles FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Users create own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()) AND is_sample = false);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()) AND is_sample = false);

CREATE POLICY "Anyone can view species" ON public.species FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Anyone can view events" ON public.events FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Users host own events" ON public.events FOR INSERT TO authenticated WITH CHECK (host_id = (select auth.uid()) AND settled_at IS NULL AND ends_at > starts_at);
CREATE POLICY "Hosts update own events" ON public.events FOR UPDATE TO authenticated USING (host_id = (select auth.uid()) AND settled_at IS NULL) WITH CHECK (host_id = (select auth.uid()) AND settled_at IS NULL);

CREATE POLICY "Anyone can view event species" ON public.event_species FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Hosts set event species" ON public.event_species FOR INSERT TO authenticated WITH CHECK (event_id IN (SELECT id FROM public.events WHERE host_id = (select auth.uid())));
CREATE POLICY "Hosts remove event species" ON public.event_species FOR DELETE TO authenticated USING (event_id IN (SELECT id FROM public.events WHERE host_id = (select auth.uid())));

CREATE POLICY "Anyone can view participants" ON public.event_participants FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Users join running events" ON public.event_participants FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()) AND event_id IN (SELECT id FROM public.events WHERE ends_at > now()));
CREATE POLICY "Users leave events" ON public.event_participants FOR DELETE TO authenticated USING (user_id = (select auth.uid()) AND event_id IN (SELECT id FROM public.events WHERE ends_at > now()));

CREATE POLICY "Anyone can view catches" ON public.catches FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Participants post own catches" ON public.catches FOR INSERT TO authenticated WITH CHECK (
  user_id = (select auth.uid())
  AND event_id IN (SELECT p.event_id FROM public.event_participants p JOIN public.events e ON e.id = p.event_id WHERE p.user_id = (select auth.uid()) AND e.ends_at > now() AND e.starts_at <= now())
);
CREATE POLICY "Users delete own catches" ON public.catches FOR DELETE TO authenticated USING (user_id = (select auth.uid()) AND event_id IN (SELECT id FROM public.events WHERE settled_at IS NULL));

CREATE POLICY "Anyone can view baitcoin" ON public.baitcoin_ledger FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Users view own reports" ON public.reports FOR SELECT TO authenticated USING (reporter_id = (select auth.uid()));
CREATE POLICY "Users file reports" ON public.reports FOR INSERT TO authenticated WITH CHECK (reporter_id = (select auth.uid()));

CREATE POLICY "Users view own blocks" ON public.blocks FOR SELECT TO authenticated USING (blocker_id = (select auth.uid()));
CREATE POLICY "Users block others" ON public.blocks FOR INSERT TO authenticated WITH CHECK (blocker_id = (select auth.uid()) AND blocked_id <> (select auth.uid()));
CREATE POLICY "Users unblock" ON public.blocks FOR DELETE TO authenticated USING (blocker_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.settle_event(p_event_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_participants integer;
  v_half integer;
  v_shares integer[] := ARRAY[50, 30, 20];
  r record;
BEGIN
  PERFORM 1 FROM public.events WHERE id = p_event_id AND ends_at <= now() AND settled_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  SELECT count(*) INTO v_participants FROM public.event_participants WHERE event_id = p_event_id;
  v_half := (v_participants * 100) / 2;

  FOR r IN
    SELECT user_id, row_number() OVER (ORDER BY best DESC, first_at ASC) AS place
    FROM (SELECT user_id, max(length_cm) AS best, min(created_at) AS first_at FROM public.catches WHERE event_id = p_event_id GROUP BY user_id) s
    ORDER BY best DESC, first_at ASC LIMIT 3
  LOOP
    INSERT INTO public.baitcoin_ledger (user_id, event_id, amount, reason)
    VALUES (r.user_id, p_event_id, (v_half * v_shares[r.place]) / 100, 'Longest fish, place ' || r.place);
  END LOOP;

  FOR r IN
    SELECT user_id, row_number() OVER (ORDER BY best DESC, first_at ASC) AS place
    FROM (SELECT user_id, max(weight_kg) AS best, min(created_at) AS first_at FROM public.catches WHERE event_id = p_event_id GROUP BY user_id) s
    ORDER BY best DESC, first_at ASC LIMIT 3
  LOOP
    INSERT INTO public.baitcoin_ledger (user_id, event_id, amount, reason)
    VALUES (r.user_id, p_event_id, (v_half * v_shares[r.place]) / 100, 'Heaviest fish, place ' || r.place);
  END LOOP;

  UPDATE public.events SET settled_at = now() WHERE id = p_event_id;
  RETURN true;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.settle_event(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.settle_event(uuid) TO anon, authenticated, service_role;

CREATE POLICY "Anyone can view catch photos" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'catch-photos');
CREATE POLICY "Users upload own photos" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'catch-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Users replace own photos" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'catch-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text) WITH CHECK (bucket_id = 'catch-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);

INSERT INTO public.species (common_name, scientific_name, water, habitat, description, typical_length_cm, typical_weight_kg, bait_tips) VALUES
('Largemouth Bass', 'Micropterus salmoides', 'Freshwater', 'Warm lakes, ponds and slow rivers with weeds, docks and sunken wood.', 'A green, wide-mouthed ambush hunter and one of the most popular sport fish. It hides near cover and strikes hard at passing prey.', 40, 1.5, 'Soft plastic worms, crankbaits and topwater lures near cover, early and late in the day.'),
('Smallmouth Bass', 'Micropterus dolomieu', 'Freshwater', 'Cool, clear lakes and rocky rivers with current.', 'Bronze coloured with dark bars, known for jumping and fighting hard for its size.', 35, 1.0, 'Tube jigs, small crankbaits and live crayfish around rocks and drop-offs.'),
('Northern Pike', 'Esox lucius', 'Freshwater', 'Weedy bays of lakes and slow rivers across the northern hemisphere.', 'A long, toothy predator that waits motionless in the weeds and attacks in a burst.', 70, 3.5, 'Large spoons, spinners and dead bait; use a wire trace because of its teeth.'),
('Common Carp', 'Cyprinus carpio', 'Freshwater', 'Still and slow waters with soft, muddy bottoms.', 'A heavy, golden-scaled bottom feeder that grows very large and is prized for long, strong runs.', 60, 6.0, 'Sweetcorn, boilies and bread fished on the bottom; feed the spot beforehand.'),
('Rainbow Trout', 'Oncorhynchus mykiss', 'Freshwater', 'Cold, clean rivers, streams and stocked lakes.', 'Silvery with a pink stripe along the side and small black spots. Feeds on insects and small fish.', 40, 1.2, 'Flies, small spinners and worms drifted with the current.'),
('Brown Trout', 'Salmo trutta', 'Freshwater', 'Cool rivers and lakes, often under banks and in deep pools.', 'Golden brown with red and black spots. Wary, and most active at dusk.', 40, 1.3, 'Dry flies and nymphs, or small minnow lures at low light.'),
('Walleye', 'Sander vitreus', 'Freshwater', 'Large, cool lakes and rivers, near the bottom over gravel and sand.', 'Olive and gold with glassy eyes that see well in the dark, so it feeds mostly at night.', 50, 1.5, 'Jigs tipped with minnows or worms, fished slowly at dawn, dusk and night.'),
('Zander', 'Sander lucioperca', 'Freshwater', 'Murky lakes, canals and slow rivers in Europe.', 'A slim predator related to the walleye with sharp fangs and a spiny back fin.', 55, 2.0, 'Soft shads on a jig head bounced along the bottom, best in low light.'),
('European Perch', 'Perca fluviatilis', 'Freshwater', 'Lakes, canals and rivers, usually in shoals near structure.', 'Green with dark stripes and red fins. Small ones are easy to catch; big ones are a real prize.', 25, 0.4, 'Worms, small spinners and drop-shot rigs near piers and reeds.'),
('Wels Catfish', 'Silurus glanis', 'Freshwater', 'Deep, slow rivers and large lakes in Europe.', 'A huge, scaleless catfish with long whiskers. One of the largest freshwater fish in the world.', 130, 25.0, 'Large live or dead baits and pellets fished near deep holes at night.'),
('Atlantic Salmon', 'Salmo salar', 'Fresh and salt water', 'Lives at sea and returns to cold rivers to spawn.', 'A powerful silver fish famous for leaping waterfalls on its way upstream.', 75, 4.5, 'Salmon flies and spoons swung across the current in river pools.'),
('European Sea Bass', 'Dicentrarchus labrax', 'Saltwater', 'Coasts, estuaries and surf beaches of Europe and North Africa.', 'A sleek silver hunter that patrols rocks and breaking waves.', 50, 1.8, 'Surface lures and soft plastics in the surf, or live sandeel.'),
('Gilthead Bream', 'Sparus aurata', 'Saltwater', 'Shallow coasts, lagoons and seagrass beds of the Mediterranean and Atlantic.', 'Silver with a golden band between the eyes. Crushes shellfish with strong teeth.', 35, 0.8, 'Crab, mussel and worm baits on light bottom rigs.'),
('Bluefin Tuna', 'Thunnus thynnus', 'Saltwater', 'Open ocean, travelling long distances in schools.', 'A giant, fast, warm-blooded fish and one of the strongest fighters in the sea.', 200, 250.0, 'Trolled lures and live bait from a boat with heavy tackle.');

INSERT INTO public.profiles (user_id, display_name, about, favorite_spots, favorite_fish, equipment, sponsors, is_sample) VALUES
('00000000-0000-4000-8000-000000000001', 'Marta Oliveira', 'Weekend angler from Porto. Catch, photo, release.', 'Douro estuary, Alqueva', 'European Sea Bass', '2.7 m spinning rod, 4000 reel, braided line', '', true),
('00000000-0000-4000-8000-000000000002', 'Jonas Lindqvist', 'Pike hunter. Cold mornings, big lures.', 'Lake Vänern', 'Northern Pike', 'Heavy baitcaster, 30 cm jerkbaits', 'Nordic Lure Co.', true),
('00000000-0000-4000-8000-000000000003', 'Dee Carter', 'Bass boat, coffee, sunrise.', 'Lake Tahoe, Clear Lake', 'Largemouth Bass', 'Medium-heavy casting rod, soft plastics', '', true),
('00000000-0000-4000-8000-000000000004', 'Kenji Mori', 'Trout streams and light tackle.', 'Lake Biwa', 'Rainbow Trout', '3-weight fly rod', '', true);

INSERT INTO public.events (id, host_id, title, description, location_name, latitude, longitude, starts_at, ends_at, any_species) VALUES
('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'Lake Tahoe Bass Open', 'A month of bass fishing around the lake. Photograph your catch on a measuring board, weigh it and let it go.', 'Lake Tahoe, USA', 39.0968, -120.0324, now() - interval '9 days', now() + interval '21 days', false),
('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'Douro Estuary Sea Bass Run', 'Shore and kayak fishing where the river meets the Atlantic.', 'Porto, Portugal', 41.1436, -8.6690, now() - interval '3 days', now() + interval '11 days', false),
('10000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000002', 'Vänern Pike Month', 'Sweden''s biggest lake, any method. Longest pike takes it.', 'Lake Vänern, Sweden', 58.9000, 13.3000, now() - interval '14 days', now() + interval '16 days', false),
('10000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000004', 'Biwa Any-Fish Weekend', 'Every species counts. Bring the family.', 'Lake Biwa, Japan', 35.2500, 136.0800, now() - interval '1 day', now() + interval '2 days', true);

INSERT INTO public.event_species (event_id, species_id)
SELECT '10000000-0000-4000-8000-000000000001'::uuid, id FROM public.species WHERE common_name IN ('Largemouth Bass', 'Smallmouth Bass')
UNION ALL SELECT '10000000-0000-4000-8000-000000000002'::uuid, id FROM public.species WHERE common_name = 'European Sea Bass'
UNION ALL SELECT '10000000-0000-4000-8000-000000000003'::uuid, id FROM public.species WHERE common_name = 'Northern Pike';

INSERT INTO public.event_participants (event_id, user_id) VALUES
('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003'),
('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001'),
('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000004'),
('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001'),
('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000002'),
('10000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000002'),
('10000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000003'),
('10000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000004');

INSERT INTO public.catches (event_id, user_id, species_id, species_name, length_cm, weight_kg, created_at)
SELECT '10000000-0000-4000-8000-000000000001'::uuid, '00000000-0000-4000-8000-000000000003'::uuid, id, common_name, 48.5::numeric, 2.3::numeric, now() - interval '6 days' FROM public.species WHERE common_name = 'Largemouth Bass'
UNION ALL SELECT '10000000-0000-4000-8000-000000000001'::uuid, '00000000-0000-4000-8000-000000000001'::uuid, id, common_name, 44.0, 2.6, now() - interval '4 days' FROM public.species WHERE common_name = 'Largemouth Bass'
UNION ALL SELECT '10000000-0000-4000-8000-000000000001'::uuid, '00000000-0000-4000-8000-000000000004'::uuid, id, common_name, 39.0, 1.1, now() - interval '2 days' FROM public.species WHERE common_name = 'Smallmouth Bass'
UNION ALL SELECT '10000000-0000-4000-8000-000000000002'::uuid, '00000000-0000-4000-8000-000000000001'::uuid, id, common_name, 61.0, 2.9, now() - interval '2 days' FROM public.species WHERE common_name = 'European Sea Bass'
UNION ALL SELECT '10000000-0000-4000-8000-000000000002'::uuid, '00000000-0000-4000-8000-000000000002'::uuid, id, common_name, 52.5, 1.9, now() - interval '1 day' FROM public.species WHERE common_name = 'European Sea Bass'
UNION ALL SELECT '10000000-0000-4000-8000-000000000003'::uuid, '00000000-0000-4000-8000-000000000002'::uuid, id, common_name, 96.0, 6.4, now() - interval '8 days' FROM public.species WHERE common_name = 'Northern Pike'
UNION ALL SELECT '10000000-0000-4000-8000-000000000003'::uuid, '00000000-0000-4000-8000-000000000003'::uuid, id, common_name, 81.5, 4.2, now() - interval '5 days' FROM public.species WHERE common_name = 'Northern Pike';