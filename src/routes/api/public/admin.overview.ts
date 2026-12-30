import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { AdminAccount } from "@/lib/api-schemas/fishing";
import { publicRead } from "@/lib/fishing.server";
import { loadAccounts, requireStaff } from "@/lib/reports.server";

export const Route = createFileRoute("/api/public/admin/overview")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getAdminOverview",
        output: z.object({ openReports: z.number(), staff: z.array(AdminAccount) }),
        handler: async ({ supabase, userId }) => {
          const rank = await requireStaff(supabase, userId);
          const [reports, staff] = await Promise.all([
            publicRead.from("reports").select("id, catch_id").eq("status", "open").limit(1000),
            loadAccounts({ staff: true }, userId, rank),
          ]);
          if (reports.error) throw reports.error;
          // One entry per reported catch, as the reports screen lists them.
          const openReports = new Set(reports.data.map((r) => r.catch_id ?? r.id)).size;
          return { openReports, staff };
        },
      }),
    ),
  },
});
