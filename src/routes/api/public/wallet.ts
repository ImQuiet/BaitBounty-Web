import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { WalletEntry } from "@/lib/api-schemas/fishing";

export const Route = createFileRoute("/api/public/wallet")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getWallet",
        output: z.object({ balance: z.number(), entries: z.array(WalletEntry) }),
        handler: async ({ supabase, userId }) => {
          // Both reads run as the caller, so they only ever see their own BaitBucks.
          const [balance, entries] = await Promise.all([
            supabase.rpc("baitcoin_balance", { p_user_id: userId }),
            supabase
              .from("baitcoin_ledger")
              .select("id, amount, reason, event_id, created_at, events(title)")
              .eq("user_id", userId)
              .order("created_at", { ascending: false })
              .order("id")
              .limit(100),
          ]);
          if (balance.error) throw balance.error;
          if (entries.error) throw entries.error;
          const rows = entries.data as unknown as {
            id: string;
            amount: number;
            reason: string;
            event_id: string | null;
            created_at: string;
            events: { title: string } | null;
          }[];
          return {
            balance: Number(balance.data ?? 0),
            entries: rows.map((row) => ({
              id: row.id,
              amount: row.amount,
              reason: row.reason,
              eventId: row.event_id,
              eventTitle: row.events?.title ?? "",
              createdAt: row.created_at,
            })),
          };
        },
      }),
    ),
  },
});
