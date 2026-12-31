import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { databaseClient, decryptText, readIntegration, serviceSecret, validYocoSignature } from "@/lib/shop-service.server";

const Event = z.object({
  id: z.string().min(1),
  type: z.string(),
  payload: z.object({
    amount: z.number().int(), mode: z.string(), status: z.string(),
    metadata: z.object({ checkoutId: z.string().min(1) }),
  }),
});

export const Route = createFileRoute("/api/public/yoco-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = await request.text();
          const supabase = databaseClient();
          const shop = await readIntegration(supabase);
          if (!shop.webhook_ciphertext) return new Response("Not configured", { status: 401 });
          const signed = await validYocoSignature(
            await decryptText(shop.webhook_ciphertext), request.headers.get("webhook-id") ?? "",
            request.headers.get("webhook-timestamp") ?? "", body, request.headers.get("webhook-signature") ?? "",
          );
          if (!signed) return new Response("Invalid signature", { status: 401 });
          const event = Event.safeParse(JSON.parse(body));
          if (!event.success || event.data.type !== "payment.succeeded" || event.data.payload.status !== "succeeded") {
            console.log("Yoco event skipped");
            return new Response("ok");
          }
          const { error } = await supabase.rpc("confirm_yoco_payment", {
            p_secret: serviceSecret(), p_event_id: event.data.id, p_checkout_id: event.data.payload.metadata.checkoutId,
            p_amount: event.data.payload.amount, p_mode: event.data.payload.mode,
          });
          if (error?.message.includes("does not match")) { console.error("Yoco payment did not match its order"); return new Response("ok"); }
          if (error) return new Response("Try again", { status: 500 });
          return new Response("ok");
        } catch (error) {
          console.error(error);
          return new Response("Try again", { status: 500 });
        }
      },
    },
  },
});
