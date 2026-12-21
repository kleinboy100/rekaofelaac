import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function StaffAccess({ onAssign, busy }: { onAssign: (event: FormEvent<HTMLFormElement>) => Promise<void>; busy: boolean }) {
  return <section className="panel-card mb-4">
    <div className="panel-heading"><div><span className="eyebrow">MOZK SOLUTIONS ONLY</span><h3>Assign staff access</h3></div></div>
    <p className="workspace-intro">The person must first create an account and verify their email. Kitchen/admin access opens the kitchen workspace; driver access opens deliveries. Customer access removes staff options.</p>
    <form className="stacked-form" onSubmit={onAssign}>
      <label>Staff email address<Input name="staffEmail" type="email" maxLength={255} required /></label>
      <label>Assigned role<Select name="staffRole" defaultValue="admin"><SelectTrigger aria-label="Assigned role"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="admin">Kitchen / admin</SelectItem><SelectItem value="driver">Driver</SelectItem><SelectItem value="customer">Customer (remove staff access)</SelectItem></SelectContent></Select></label>
      <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Assign staff access"}</Button>
    </form>
  </section>;
}