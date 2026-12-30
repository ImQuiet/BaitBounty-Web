import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { publicRead } from "@/lib/fishing.server";
import { emailOwnerAboutReport } from "@/lib/reports.server";

export const Route = createFileRoute("/api/public/reports")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "reportCatch",
        input: z.object({ catchId: z.uuid(), reason: z.string().trim().max(300) }),
        output: z.object({ reported: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          const found = await publicRead
            .from("catches")
            .select("user_id, status")
            .eq("id", input.catchId)
            .maybeSingle();
          if (found.error) throw found.error;
          if (!found.data) throw apiError(404, "Catch not found");
          if (found.data.status !== "approved")
            throw apiError(409, "Only approved catches can be reported");
          if (found.data.user_id === userId)
            throw apiError(409, "You cannot report your own catch");
          // One report per person and catch; a second tap changes nothing.
          const mine = await supabase
            .from("reports")
            .select("id")
            .eq("reporter_id", userId)
            .eq("catch_id", input.catchId)
            .limit(1);
          if (mine.error) throw mine.error;
          if (mine.data.length > 0) return { reported: true };
          const { data, error } = await supabase
            .from("reports")
            .insert({
              reporter_id: userId,
              catch_id: input.catchId,
              reported_user_id: found.data.user_id,
              reason: input.reason,
            })
            .select("id")
            .single();
          if (error) throw error;
          await emailOwnerAboutReport(data.id);
          return { reported: true };
        },
      }),
    ),
  },
});
