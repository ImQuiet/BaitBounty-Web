import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/blocks")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "blockUser",
        input: z.object({ userId: z.uuid() }),
        output: z.object({ blocked: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          if (input.userId === userId) throw apiError(400, "You cannot block yourself");
          const { error } = await supabase
            .from("blocks")
            .upsert(
              { blocker_id: userId, blocked_id: input.userId },
              { onConflict: "blocker_id,blocked_id", ignoreDuplicates: true },
            );
          if (error) throw error;
          return { blocked: true };
        },
      }),
      apiDelete({
        name: "unblockUser",
        input: z.object({ userId: z.uuid() }),
        output: z.object({ blocked: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          const { error } = await supabase
            .from("blocks")
            .delete()
            .eq("blocker_id", userId)
            .eq("blocked_id", input.userId);
          if (error) throw error;
          return { blocked: false };
        },
      }),
    ),
  },
});
