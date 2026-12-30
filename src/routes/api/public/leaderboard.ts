import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { CountryCode, LeaderboardKind, RankedAngler } from "@/lib/api-schemas/fishing";
import { publicRead, signedUrls } from "@/lib/fishing.server";

export const Route = createFileRoute("/api/public/leaderboard")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getLeaderboard",
        public: true,
        input: z.object({ countryCode: CountryCode.optional(), board: LeaderboardKind.optional() }),
        output: z.object({ anglers: z.array(RankedAngler) }),
        handler: async ({ input, supabase, userId }) => {
          // Ranked in the database; only the fields the leaderboard shows leave this handler.
          const { data, error } = await publicRead.rpc("angler_ranking", {
            p_country: input.countryCode ?? "",
            p_sort: input.board ?? "wins",
            p_limit: 50,
          });
          if (error) throw error;

          const hidden = new Set<string>();
          if (userId) {
            const blocks = await supabase
              .from("blocks")
              .select("blocked_id")
              .eq("blocker_id", userId);
            if (blocks.error) throw blocks.error;
            for (const row of blocks.data) hidden.add(row.blocked_id);
          }
          const rows = data.filter((row) => !hidden.has(row.user_id));
          const urls = await signedUrls(
            supabase,
            rows.map((row) => row.avatar_path),
          );
          return {
            anglers: rows.map((row, index) => ({
              rank: index + 1,
              userId: row.user_id,
              userName: row.display_name,
              avatarUrl: row.avatar_path ? (urls.get(row.avatar_path) ?? null) : null,
              countryCode: row.country_code,
              wins: Number(row.wins),
              bestWeightKg: row.best_weight_kg === null ? null : Number(row.best_weight_kg),
              catchCount: Number(row.catch_count),
              mine: row.user_id === userId,
            })),
          };
        },
      }),
    ),
  },
});
