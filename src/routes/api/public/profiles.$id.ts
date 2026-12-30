import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { Profile } from "@/lib/api-schemas/fishing";
import { loadProfile } from "@/lib/fishing.server";

export const Route = createFileRoute("/api/public/profiles/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getProfile",
        input: z.object({ id: z.uuid() }),
        output: Profile,
        handler: async ({ input, supabase, userId }) => loadProfile(supabase, input.id, userId),
      }),
    ),
  },
});
