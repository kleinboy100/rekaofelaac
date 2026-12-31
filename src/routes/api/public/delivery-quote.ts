import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { failure, mapbox, readIntegration, requireUser, ServiceError, serviceSecret } from "@/lib/shop-service.server";

const Input = z.object({
  address: z.string().trim().min(5).max(500),
  longitude: z.number().min(-180).max(180),
  latitude: z.number().min(-90).max(90),
});
const Geocode = z.object({ features: z.array(z.object({ geometry: z.object({ coordinates: z.tuple([z.number(), z.number()]) }) })) });
const Directions = z.object({ routes: z.array(z.object({ distance: z.number() })) });

export const Route = createFileRoute("/api/public/delivery-quote")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { supabase } = await requireUser(request);
          const parsed = Input.safeParse(await request.json());
          if (!parsed.success) throw new ServiceError(400, "Choose your address from the suggestions.");
          const shop = await readIntegration(supabase);
          let origin = shop.longitude !== null && shop.latitude !== null ? [shop.longitude, shop.latitude] : undefined;
          if (!origin) {
            const found = Geocode.parse(await mapbox("/search/geocode/v6/forward", { q: shop.restaurant_address, country: "za", limit: "1" }));
            origin = found.features[0]?.geometry.coordinates;
          }
          if (!origin) throw new ServiceError(502, "The restaurant location could not be found. Please contact the restaurant.");
          const route = Directions.parse(await mapbox(
            `/directions/v5/mapbox/driving/${origin[0]},${origin[1]};${parsed.data.longitude},${parsed.data.latitude}`,
            { overview: "false", alternatives: "false" },
          ));
          const meters = route.routes[0]?.distance;
          if (meters === undefined) throw new ServiceError(422, "We could not find a driving route to that address.");
          const { data, error } = await supabase.rpc("issue_delivery_quote", {
            p_secret: serviceSecret(), p_address: parsed.data.address, p_longitude: parsed.data.longitude,
            p_latitude: parsed.data.latitude, p_distance_meters: Math.round(meters),
          });
          if (error) throw new ServiceError(422, "A delivery price could not be worked out for that address.");
          return Response.json({ id: data.id, address: data.address, distanceMeters: data.distance_meters, fee: data.fee });
        } catch (error) { return failure(error); }
      },
    },
  },
});
