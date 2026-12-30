import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { EventDetail } from "@/lib/api-schemas/fishing";
import { payouts } from "@/lib/baitcoin";
import { loadEvent, profileNames, publicRead, signedUrls } from "@/lib/fishing.server";
import { canSeeWeightProof } from "@/lib/moderation";

export const Route = createFileRoute("/api/public/events/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getEvent",
        public: true,
        input: z.object({ id: z.uuid() }),
        output: EventDetail,
        handler: async ({ input, supabase, userId }) => {
          // Pays out BaitBucks the first time a signed-in angler opens an event after it has ended.
          if (userId) {
            const settled = await supabase.rpc("settle_event", { p_event_id: input.id });
            if (settled.error) console.error("Could not settle event", settled.error);
          }

          const event = await loadEvent(supabase, userId, input.id);
          const { data: catches, error } = await publicRead
            .from("catches")
            .select(
              "id, user_id, species_name, length_cm, weight_kg, photo_path, proof_path, created_at, status",
            )
            .eq("event_id", input.id)
            .order("created_at", { ascending: true })
            .order("id")
            .limit(1000);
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
          // Catches and their photos are shown to signed-in anglers only; others see the count.
          // Only catches the host approved are ranked.
          const approved = catches.filter((c) => c.status === "approved");
          const visible = userId ? approved.filter((c) => !hidden.has(c.user_id)) : [];
          const isHost = userId !== null && userId === event.hostId;
          const queue = isHost ? catches.filter((c) => c.status === "pending") : [];
          const mine = userId ? catches.filter((c) => c.user_id === userId) : [];
          const names = await profileNames(
            supabase,
            [...visible, ...queue].map((c) => c.user_id),
          );
          const prizes = payouts(event.participantCount);

          const rank = (metric: "length_cm" | "weight_kg", places: number[]) => {
            const seen = new Set<string>();
            return [...visible]
              .sort((a, b) => Number(b[metric]) - Number(a[metric]))
              .filter((c) => (seen.has(c.user_id) ? false : (seen.add(c.user_id), true)))
              .slice(0, 25)
              .map((c, index) => ({ row: c, prize: places[index] ?? 0 }));
          };
          const longest = rank("length_cm", prizes.longest);
          const heaviest = rank("weight_kg", prizes.heaviest);
          const waiting = queue.map((row) => ({ row, prize: 0 }));
          const shown = [...longest, ...heaviest, ...waiting];
          const urls = await signedUrls(supabase, [
            ...shown.flatMap(({ row }) => [
              row.photo_path,
              canSeeWeightProof(userId, row.user_id, event.hostId) ? row.proof_path : null,
            ]),
            ...shown.map(({ row }) => names.get(row.user_id)?.avatarPath),
          ]);
          const link = (path: string | null | undefined) =>
            path ? (urls.get(path) ?? null) : null;
          const toEntry = ({ row, prize }: (typeof shown)[number]) => ({
            catchId: row.id,
            userId: row.user_id,
            userName: names.get(row.user_id)?.name ?? "Angler",
            avatarUrl: link(names.get(row.user_id)?.avatarPath),
            speciesName: row.species_name,
            lengthCm: Number(row.length_cm),
            weightKg: Number(row.weight_kg),
            photoUrl: link(row.photo_path),
            proofUrl: canSeeWeightProof(userId, row.user_id, event.hostId) ? link(row.proof_path) : null,
            caughtAt: row.created_at,
            // BaitBucks is private: an angler sees only what their own place wins.
            prize: row.user_id === userId ? prize : 0,
            mine: row.user_id === userId,
          });

          return {
            event,
            longest: longest.map(toEntry),
            heaviest: heaviest.map(toEntry),
            catchCount: userId ? visible.length : approved.length,
            isHost,
            reviewQueue: waiting.map(toEntry),
            myWaiting: mine.filter((c) => c.status === "pending").length,
            myRejected: mine.filter((c) => c.status === "rejected").length,
          };
        },
      }),
    ),
  },
});
