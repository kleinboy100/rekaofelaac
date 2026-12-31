import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { encryptText, failure, requireUser, ServiceError, WEBHOOK_URL, yoco } from "@/lib/shop-service.server";

const Input = z.object({ secretKey: z.string().trim().regex(/^sk_(test|live)_[A-Za-z0-9]{8,200}$/) });
const Subscription = z.object({ secret: z.string().startsWith("whsec_") });

export const Route = createFileRoute("/api/public/yoco-settings")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { supabase, userId } = await requireUser(request);
          const admin = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
          if (admin.error || !admin.data) throw new ServiceError(403, "Only kitchen administrators can change payment settings.");
          const parsed = Input.safeParse(await request.json());
          if (!parsed.success) throw new ServiceError(400, "Enter the Yoco secret key. It starts with sk_test_ or sk_live_.");
          const secretKey = parsed.data.secretKey;
          // Registering the payment notification address also proves the key works.
          const subscription = Subscription.parse(await yoco(secretKey, "/webhooks", { method: "POST", body: { name: "re-kaofela-orders", url: WEBHOOK_URL } }));
          const mode = secretKey.startsWith("sk_live_") ? "live" : "test";
          const saved = await supabase.from("shop_integrations").update({
            yoco_ciphertext: await encryptText(secretKey), webhook_ciphertext: await encryptText(subscription.secret),
            yoco_mode: mode, webhook_url: WEBHOOK_URL, updated_at: new Date().toISOString(),
          }).eq("id", true).select("id");
          if (saved.error || saved.data.length !== 1) throw new ServiceError(500, "The key was accepted by Yoco but could not be saved. Please try again.");
          return Response.json({ mode });
        } catch (error) { return failure(error); }
      },
    },
  },
});
