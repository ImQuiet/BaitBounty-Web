import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { BanDuration, ReportedCatch } from "@/lib/api-schemas/fishing";
import { loadOpenReports, requireStaff } from "@/lib/reports.server";

export const Route = createFileRoute("/api/public/moderation/reports")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listReports",
        output: z.object({ reports: z.array(ReportedCatch) }),
        handler: async ({ supabase, userId }) => {
          await requireStaff(supabase, userId);
          return { reports: await loadOpenReports() };
        },
      }),
      apiPost({
        name: "decideReport",
        input: z.object({
          reportId: z.uuid(),
          /** Who is banned; "none" dismisses the report. */
          target: z.enum(["host", "angler", "both", "none"]),
          duration: BanDuration.optional(),
        }),
        output: z.object({ bans: z.number() }),
        handler: async ({ input, supabase, userId }) => {
          await requireStaff(supabase, userId);
          if (input.target !== "none" && !input.duration)
            throw apiError(409, "Choose how long the ban lasts");
          // The database function checks the admin role again and writes the bans.
          const { data, error } = await supabase.rpc("decide_report", {
            p_report_id: input.reportId,
            p_target: input.target,
            p_duration: input.duration ?? "24h",
          });
          if (error) throw error;
          return { bans: Number(data ?? 0) };
        },
      }),
    ),
  },
});
