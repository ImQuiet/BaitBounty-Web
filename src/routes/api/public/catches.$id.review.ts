import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { assertNotBanned, publicRead } from "@/lib/fishing.server";

export const Route = createFileRoute("/api/public/catches/$id/review")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "reviewCatch",
        input: z.object({ id: z.uuid(), approve: z.boolean() }),
        output: z.object({ status: z.enum(["approved", "rejected"]) }),
        handler: async ({ input, supabase, userId }) => {
          const found = await publicRead
            .from("catches")
            .select("status, events(host_id)")
            .eq("id", input.id)
            .maybeSingle();
          if (found.error) throw found.error;
          const row = found.data as unknown as {
            status: string;
            events: { host_id: string } | null;
          } | null;
          if (!row || row.events?.host_id !== userId)
            throw apiError(403, "Only the host can review catches in this event");
          await assertNotBanned(supabase, userId);
          // Runs as the caller; the database checks the host again and refuses a catch that was already reviewed.
          const { data, error } = await supabase.rpc("review_catch", {
            p_catch_id: input.id,
            p_approve: input.approve,
          });
          if (error) throw error;
          if (data !== true) throw apiError(409, "This catch was already reviewed");
          return { status: input.approve ? ("approved" as const) : ("rejected" as const) };
        },
      }),
    ),
  },
});
