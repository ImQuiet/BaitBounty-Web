import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPut } from "@/lib/api-route";
import { CountryCode, Profile } from "@/lib/api-schemas/fishing";
import { assertNotBanned, ensureProfile, loadProfile, uploadPhoto } from "@/lib/fishing.server";

export const Route = createFileRoute("/api/public/profile")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMyProfile",
        input: z.object({ fallbackName: z.string().max(80).optional() }),
        output: Profile,
        handler: async ({ input, supabase, userId }) => {
          await ensureProfile(supabase, userId, input.fallbackName);
          return loadProfile(supabase, userId, userId);
        },
      }),
      apiPut({
        name: "updateMyProfile",
        input: z.object({
          displayName: z.string().trim().min(1).max(60),
          about: z.string().trim().max(600),
          favoriteSpots: z.string().trim().max(300),
          favoriteFish: z.string().trim().max(300),
          equipment: z.string().trim().max(600),
          sponsors: z.string().trim().max(300),
          avatarBase64: z.string().min(100).optional(),
          countryCode: CountryCode.optional(),
        }),
        output: Profile,
        handler: async ({ input, supabase, userId }) => {
          await assertNotBanned(supabase, userId);
          const avatarPath = input.avatarBase64
            ? await uploadPhoto(supabase, userId, input.avatarBase64, "avatar")
            : undefined;
          const { error } = await supabase.from("profiles").upsert(
            {
              user_id: userId,
              display_name: input.displayName,
              about: input.about,
              favorite_spots: input.favoriteSpots,
              favorite_fish: input.favoriteFish,
              equipment: input.equipment,
              sponsors: input.sponsors,
              updated_at: new Date().toISOString(),
              ...(avatarPath ? { avatar_path: avatarPath } : {}),
              ...(input.countryCode === undefined ? {} : { country_code: input.countryCode }),
            },
            { onConflict: "user_id" },
          );
          if (error) throw error;
          return loadProfile(supabase, userId, userId);
        },
      }),
    ),
  },
});
