import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { MIN_PARTICIPANTS } from "@/lib/baitcoin";
import { assertNotBanned, loadEvent, uploadPhoto, waterMatches } from "@/lib/fishing.server";

export const Route = createFileRoute("/api/public/events/$id/catches")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "submitCatch",
        input: z.object({
          id: z.uuid(),
          speciesId: z.uuid().nullable(),
          speciesName: z.string().trim().min(1).max(80),
          lengthCm: z.number().positive().max(2000),
          weightKg: z.number().positive().max(2000),
          photoBase64: z.string().min(100),
          proofBase64: z.string().min(100),
        }),
        output: z.object({ catchId: z.uuid() }),
        handler: async ({ input, supabase, userId }) => {
          await assertNotBanned(supabase, userId);
          const event = await loadEvent(supabase, userId, input.id);
          if (event.ended) throw apiError(409, "This event has ended");
          if (!event.joined) throw apiError(403, "Join the event before posting a catch");
          if (!event.started)
            throw apiError(409, `This event starts when ${MIN_PARTICIPANTS} anglers have joined`);
          if (event.water !== "any" && input.speciesId) {
            const fish = await supabase
              .from("species")
              .select("water")
              .eq("id", input.speciesId)
              .maybeSingle();
            if (fish.error) throw fish.error;
            if (fish.data && !waterMatches(event.water, fish.data.water)) {
              throw apiError(409, `Only ${event.water} fish count in this event`);
            }
          }
          if (!event.anySpecies && !event.species.some((s) => s.id === input.speciesId)) {
            throw apiError(400, "That species does not count in this event");
          }
          const [photoPath, proofPath] = await Promise.all([
            uploadPhoto(supabase, userId, input.photoBase64, "catch"),
            uploadPhoto(supabase, userId, input.proofBase64, "proof"),
          ]);
          const { data, error } = await supabase
            .from("catches")
            .insert({
              event_id: input.id,
              user_id: userId,
              species_id: input.speciesId,
              species_name: input.speciesName,
              length_cm: input.lengthCm,
              weight_kg: input.weightKg,
              photo_path: photoPath,
              proof_path: proofPath,
            })
            .select("id")
            .single();
          if (error) throw error;
          return { catchId: data.id };
        },
      }),
    ),
  },
});
