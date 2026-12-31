import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { failure, mapbox, requireUser, ServiceError } from "@/lib/shop-service.server";

const Features = z.object({
  features: z.array(z.object({
    geometry: z.object({ coordinates: z.tuple([z.number(), z.number()]) }),
    properties: z.object({ full_address: z.string().optional(), name: z.string().optional(), place_formatted: z.string().optional() }),
  })),
});

export const Route = createFileRoute("/api/public/address-search")({
  server: {
    handlers: {
      // Signed-in customers only, so the address lookup cannot be used by strangers.
      GET: async ({ request }) => {
        try {
          await requireUser(request);
          const term = (new URL(request.url).searchParams.get("q") ?? "").trim();
          if (term.length < 3 || term.length > 200) throw new ServiceError(400, "Type at least three characters of your address.");
          const result = Features.parse(await mapbox("/search/geocode/v6/forward", {
            q: term, country: "za", autocomplete: "true", limit: "6", proximity: "26.67,-26.86", types: "address,street,neighborhood,locality,place",
          }));
          return Response.json({
            suggestions: result.features.map((feature) => ({
              label: feature.properties.full_address ?? [feature.properties.name, feature.properties.place_formatted].filter(Boolean).join(", "),
              longitude: feature.geometry.coordinates[0],
              latitude: feature.geometry.coordinates[1],
            })).filter((suggestion) => suggestion.label.length >= 5),
          });
        } catch (error) { return failure(error); }
      },
    },
  },
});
