import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { AccountRole, AdminAccount, BanDuration } from "@/lib/api-schemas/fishing";
import { loadAccounts, requireStaff } from "@/lib/reports.server";

export const Route = createFileRoute("/api/public/admin/accounts")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "findAccount",
        input: z.object({ code: z.string().trim().min(1).max(20) }),
        output: z.object({ account: AdminAccount.nullable() }),
        handler: async ({ input, supabase, userId }) => {
          const rank = await requireStaff(supabase, userId);
          const [account] = await loadAccounts({ code: input.code.toUpperCase() }, userId, rank);
          return { account: account ?? null };
        },
      }),
      apiPost({
        name: "changeAccount",
        input: z.object({
          userId: z.uuid(),
          action: z.enum(["role", "suspend", "lift"]),
          role: AccountRole.optional(),
          duration: BanDuration.optional(),
        }),
        output: z.object({ account: AdminAccount }),
        handler: async ({ input, supabase, userId }) => {
          const rank = await requireStaff(supabase, userId);
          const [before] = await loadAccounts({ userId: input.userId }, userId, rank);
          if (!before) throw apiError(404, "Account not found");
          if (input.action === "role") {
            if (!input.role) throw apiError(409, "Choose a role first");
            if (!before.canSetRoles.includes(input.role)) throw apiError(403, "You cannot give this role");
          } else if (!before.canSuspend) {
            throw apiError(403, "You cannot change an account of the same or a higher rank");
          }
          if (input.action === "suspend" && !input.duration)
            throw apiError(409, "Choose how long the suspension lasts");
          // Each database function checks the same rules again as the caller and does the write.
          const { error } =
            input.action === "role"
              ? await supabase.rpc("admin_set_role", { p_user_id: input.userId, p_role: input.role ?? "user" })
              : input.action === "suspend"
                ? await supabase.rpc("admin_suspend", {
                    p_user_id: input.userId,
                    p_duration: input.duration ?? "24h",
                  })
                : await supabase.rpc("admin_lift_suspension", { p_user_id: input.userId });
          if (error) throw error;
          const [account] = await loadAccounts({ userId: input.userId }, userId, rank);
          if (!account) throw apiError(404, "Account not found");
          return { account };
        },
      }),
    ),
  },
});
