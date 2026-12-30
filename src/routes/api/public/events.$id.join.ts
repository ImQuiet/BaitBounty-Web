import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { Event } from "@/lib/api-schemas/fishing";
import { assertNotBanned, ensureProfile, loadEvent } from "@/lib/fishing.server";

export const Route = createFileRoute("/api/public/events/$id/join")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "joinEvent",
        input: z.object({ id: z.uuid(), name: z.string().max(80).optional() }),
        output: Event,
        handler: async ({ input, supabase, userId }) => {
          const event = await loadEvent(supabase, userId, input.id);
          if (event.ended) throw apiError(409, "This event has ended");
          await assertNotBanned(supabase, userId);
          await ensureProfile(supabase, userId, input.name);
          const { error } = await supabase
            .from("event_participants")
            .upsert(
              { event_id: input.id, user_id: userId },
              { onConflict: "event_id,user_id", ignoreDuplicates: true },
            );
          if (error) throw error;
          return loadEvent(supabase, userId, input.id);
        },
      }),
      apiDelete({
        name: "leaveEvent",
        input: z.object({ id: z.uuid() }),
        output: Event,
        handler: async ({ input, supabase, userId }) => {
          const { error } = await supabase
            .from("event_participants")
            .delete()
            .eq("event_id", input.id)
            .eq("user_id", userId);
          if (error) throw error;
          return loadEvent(supabase, userId, input.id);
        },
      }),
    ),
  },
});
