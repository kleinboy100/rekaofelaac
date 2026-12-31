import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

export const DeliveryQuote = z.object({ id: z.string(), address: z.string(), distanceMeters: z.number(), fee: z.number() });
export type DeliveryQuote = z.infer<typeof DeliveryQuote>;
export const AddressSuggestions = z.object({ suggestions: z.array(z.object({ label: z.string(), longitude: z.number(), latitude: z.number() })) });
export type AddressSuggestion = z.infer<typeof AddressSuggestions>["suggestions"][number];
const Failure = z.object({ error: z.string() });

// Calls the shop's secure services as the signed-in person.
export async function callShop(path: string, body?: unknown): Promise<unknown> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Sign in to continue.");
  const response = await fetch(`/api/public/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const failed = Failure.safeParse(payload);
    throw new Error(failed.success ? failed.data.error : "Something went wrong. Please try again.");
  }
  return payload;
}
