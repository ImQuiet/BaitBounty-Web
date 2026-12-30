import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { Species } from "@/lib/api-schemas/fishing";

export const Route = createFileRoute("/api/public/species")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listSpecies",
        public: true,
        output: z.object({ species: z.array(Species) }),
        handler: async ({ supabase, request }) => {
          // Pictures are stored as site paths; the phone needs the full address.
          const site = (process.env["LOVABLE_SITE_URL"] ?? new URL(request.url).origin).replace(
            /\/+$/,
            "",
          );
          const { data, error } = await supabase
            .from("species")
            .select(
              "id, common_name, scientific_name, water, habitat, description, typical_length_cm, typical_weight_kg, bait_tips, image_url",
            )
            .order("common_name")
            .limit(500);
          if (error) throw error;
          return {
            species: data.map((row) => ({
              id: row.id,
              name: row.common_name,
              scientificName: row.scientific_name,
              water: row.water,
              habitat: row.habitat,
              description: row.description,
              typicalLengthCm:
                row.typical_length_cm === null ? null : Number(row.typical_length_cm),
              typicalWeightKg:
                row.typical_weight_kg === null ? null : Number(row.typical_weight_kg),
              baitTips: row.bait_tips,
              imageUrl: row.image_url
                ? row.image_url.startsWith("/")
                  ? site + row.image_url
                  : row.image_url
                : null,
            })),
          };
        },
      }),
    ),
  },
});
