import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CreditCard, MapPin, ShieldCheck } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { callShop } from "@/lib/shop-api";
import { DELIVERY_RATE_PER_KM } from "@/lib/delivery-utils";

const Saved = z.object({ mode: z.string() });

export function PaymentSettings() {
  const queryClient = useQueryClient();
  const [secretKey, setSecretKey] = useState("");
  const settings = useQuery({
    queryKey: ["shop-integrations"],
    queryFn: async () => {
      const { data, error } = await supabase.from("shop_integrations").select("restaurant_address, yoco_mode").maybeSingle();
      if (error) throw new Error("Payment settings could not load.");
      return data;
    },
  });
  const save = useMutation({
    mutationFn: async (key: string) => Saved.parse(await callShop("yoco-settings", { secretKey: key })),
    onSuccess: async () => {
      setSecretKey("");
      await queryClient.invalidateQueries({ queryKey: ["shop-integrations"] });
      await queryClient.invalidateQueries({ queryKey: ["online-payments-available"] });
    },
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate(secretKey.trim());
  }
  const mode = settings.data?.yoco_mode;
  return <>
    <div className="workspace-title-row"><div><p className="eyebrow">MONEY & DISTANCE</p><h2>Payments & delivery</h2><p className="workspace-intro">Connect Yoco so customers can pay online, and see how delivery is priced.</p></div><span className="role-badge admin-badge"><ShieldCheck size={14} />Kitchen administrators only</span></div>
    <div className="driver-invite-layout">
      <section className="panel-card">
        <div className="panel-heading"><div><span className="eyebrow">ONLINE PAYMENT</span><h3>Yoco keys</h3></div><div className="panel-round-icon"><CreditCard size={18} /></div></div>
        <p className="delivery-help" role="status">{settings.isPending ? "Checking Yoco connection…" : mode ? `Yoco is connected in ${mode} mode. Customers can choose Pay online at checkout.` : "Yoco is not connected yet. Customers can only pay cash until a key is saved."}</p>
        <form className="stacked-form" onSubmit={submit}>
          <label>Yoco secret key<Input type="password" autoComplete="off" value={secretKey} maxLength={220} required
            onChange={(event) => setSecretKey(event.currentTarget.value)} placeholder="sk_test_… or sk_live_…" /></label>
          <p className="delivery-help">Find it in the Yoco Business Portal under Sales → Payment gateway. Only the secret key is needed; it is stored encrypted and never shown again. Use the test key first, then replace it with the live key.</p>
          {save.isError && <p className="inline-error" role="alert">{save.error.message}</p>}
          {save.isSuccess && <p className="delivery-help" role="status">Key saved and checked with Yoco ({save.data.mode} mode).</p>}
          <Button type="submit" disabled={save.isPending}>{save.isPending ? "Checking with Yoco…" : mode ? "Replace Yoco key" : "Save Yoco key"}</Button>
        </form>
      </section>
      <section className="panel-card">
        <div className="panel-heading"><div><span className="eyebrow">DELIVERY PRICING</span><h3>R{DELIVERY_RATE_PER_KM} per km</h3></div><div className="panel-round-icon"><MapPin size={18} /></div></div>
        <p className="delivery-help">Customers choose their address from the map suggestions. The delivery fee is the driving distance from the restaurant multiplied by R{DELIVERY_RATE_PER_KM}. Collection is free.</p>
        <p className="delivery-help"><strong>Measured from:</strong> {settings.data?.restaurant_address ?? "…"}</p>
        <p className="delivery-help">Deliveries costing more than R50 still need at least R150.00 in meals.</p>
      </section>
    </div>
  </>;
}
