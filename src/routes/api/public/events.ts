import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { CountryCode, Event, EventScope, EventWater } from "@/lib/api-schemas/fishing";
import {
  assertNotBanned,
  ensureProfile,
  loadEvent,
  loadEvents,
  waterMatches,
} from "@/lib/fishing.server";

export const Route = createFileRoute("/api/public/events")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listEvents",
        public: true,
        output: z.object({ events: z.array(Event) }),
        handler: async ({ supabase, userId }) => ({ events: await loadEvents(supabase, userId) }),
      }),
      apiPost({
        name: "createEvent",
        input: z.object({
          title: z.string().trim().min(3).max(80),
          description: z.string().trim().max(1000),
          locationName: z.string().trim().max(80),
          latitude: z.number().min(-85).max(85),
          longitude: z.number().min(-180).max(180),
          durationDays: z.number().int().min(1).max(365),
          anySpecies: z.boolean(),
          speciesIds: z.array(z.uuid()).max(20),
          hostName: z.string().max(80).optional(),
          scope: EventScope.optional(),
          countryCode: CountryCode.optional(),
          regionName: z.string().trim().max(80).optional(),
          water: EventWater.optional(),
          /** The host has read and accepted the hosting rules shown before creating the event. */
          acceptedHostRules: z.literal(true),
        }),
        output: Event,
        handler: async ({ input, supabase, userId }) => {
          await assertNotBanned(supabase, userId);
          await ensureProfile(supabase, userId, input.hostName);
          const anySpecies = input.anySpecies || input.speciesIds.length === 0;
          const scope = input.scope ?? "spot";
          const water = input.water ?? "any";
          const countryCode = scope === "global" ? "" : (input.countryCode ?? "");
          const regionName = scope === "region" ? (input.regionName ?? "") : "";
          if ((scope === "country" || scope === "region") && !countryCode)
            throw apiError(409, "Choose the country for this event");
          if (scope === "region" && !regionName)
            throw apiError(409, "Name the state or city for this event");
          if (!anySpecies && water !== "any") {
            const chosen = await supabase
              .from("species")
              .select("id, water")
              .in("id", input.speciesIds);
            if (chosen.error) throw chosen.error;
            if (chosen.data.some((s) => !waterMatches(water, s.water))) {
              throw apiError(409, `Choose only ${water} fish for this event`);
            }
          }
          const { data, error } = await supabase
            .from("events")
            .insert({
              host_id: userId,
              title: input.title,
              description: input.description,
              location_name: input.locationName,
              latitude: input.latitude,
              longitude: input.longitude,
              ends_at: new Date(Date.now() + input.durationDays * 86_400_000).toISOString(),
              any_species: anySpecies,
              scope,
              country_code: countryCode,
              region_name: regionName,
              water,
              duration_days: input.durationDays,
              host_rules_accepted_at: new Date().toISOString(),
            })
            .select("id")
            .single();
          if (error) throw error;
          if (!anySpecies) {
            const species = await supabase
              .from("event_species")
              .insert(input.speciesIds.map((species_id) => ({ event_id: data.id, species_id })));
            if (species.error) throw species.error;
          }
          const join = await supabase
            .from("event_participants")
            .insert({ event_id: data.id, user_id: userId });
          if (join.error) throw join.error;
          return loadEvent(supabase, userId, data.id);
        },
      }),
    ),
  },
});
