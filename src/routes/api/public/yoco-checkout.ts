import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { decryptText, failure, readIntegration, requireUser, returnOrigin, ServiceError, serviceSecret, yoco } from "@/lib/shop-service.server";

const Input = z.object({ orderId: z.uuid() });
const Checkout = z.object({ id: z.string().min(1), redirectUrl: z.url() });

export const Route = createFileRoute("/api/public/yoco-checkout")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { supabase, userId } = await requireUser(request);
          const parsed = Input.safeParse(await request.json());
          if (!parsed.success) throw new ServiceError(400, "That order could not be found.");
          const order = await supabase.from("orders").select("id, total, payment_provider, online_payment_status, yoco_redirect_url")
            .eq("id", parsed.data.orderId).eq("customer_id", userId).maybeSingle();
          if (order.error || !order.data) throw new ServiceError(404, "That order could not be found.");
          if (order.data.payment_provider !== "yoco" || order.data.online_payment_status !== "pending") throw new ServiceError(409, "This order does not need an online payment.");
          const shop = await readIntegration(supabase);
          if (!shop.yoco_ciphertext) throw new ServiceError(409, "Online payments are not set up yet.");
          const origin = returnOrigin(request);
          const checkout = Checkout.parse(await yoco(await decryptText(shop.yoco_ciphertext), "/checkouts", {
            method: "POST", idempotencyKey: order.data.id,
            body: {
              amount: Math.round(order.data.total * 100), currency: "ZAR",
              successUrl: `${origin}/?payment=success`, cancelUrl: `${origin}/?payment=cancelled`, failureUrl: `${origin}/?payment=failed`,
              metadata: { orderId: order.data.id },
            },
          }));
          const saved = await supabase.rpc("save_yoco_checkout", {
            p_secret: serviceSecret(), p_order_id: order.data.id, p_checkout_id: checkout.id, p_redirect_url: checkout.redirectUrl,
          });
          if (saved.error) throw new ServiceError(500, "The payment page could not be prepared. Please try again.");
          return Response.json({ redirectUrl: checkout.redirectUrl });
        } catch (error) { return failure(error); }
      },
    },
  },
});
