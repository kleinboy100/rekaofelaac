import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { suggestDeliveryZones, type DeliveryZone } from "@/lib/delivery-utils";
import { money } from "@/components/rekaofela-model";

export function DeliveryAddress({ address, onAddress, area, onArea, zones, loading, failed, onRetry }: {
  address: string; onAddress: (value: string) => void; area: string; onArea: (value: string) => void;
  zones: DeliveryZone[]; loading: boolean; failed: boolean; onRetry: () => void;
}) {
  const [focused, setFocused] = useState(false);
  const suggestions = suggestDeliveryZones(zones, address);
  function chooseArea(name: string) {
    onArea(name);
    const normalized = address.trim();
    const zone = zones.find((row) => row.name === name);
    const alreadyPresent = zone?.search_terms.some((term) => normalized.toLowerCase().includes(term));
    onAddress(alreadyPresent ? normalized : [normalized, name].filter(Boolean).join(", "));
    setFocused(false);
  }
  return <div className="delivery-address-fields">
    <label htmlFor="delivery-address">Delivery address</label>
    <Input id="delivery-address" name="deliveryAddress" autoComplete="street-address" value={address}
      onChange={(event) => { onAddress(event.target.value); onArea(""); setFocused(true); }}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      maxLength={500} required placeholder="Street number, street and area" aria-describedby="delivery-address-help" />
    {focused && address.trim().length >= 2 && suggestions.length > 0 && <div className="delivery-suggestions" aria-label="Delivery address suggestions">
      {suggestions.map((zone) => <button key={zone.name} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => chooseArea(zone.name)}>
        <span>{zone.name}</span><strong>{money(zone.fee)}</strong>
      </button>)}
    </div>}
    <p id="delivery-address-help" className="delivery-help">Type your address and choose a suggested area. Include your street and house number. Only the listed areas are available.</p>
    <label htmlFor="delivery-area">Delivery area</label>
    <Select value={area} onValueChange={chooseArea} disabled={loading || failed}>
      <SelectTrigger id="delivery-area" aria-label="Delivery area"><SelectValue placeholder={loading ? "Loading areas…" : "Choose your delivery area"} /></SelectTrigger>
      <SelectContent>{zones.map((zone) => <SelectItem key={zone.name} value={zone.name}>{zone.name} · {money(zone.fee)}</SelectItem>)}</SelectContent>
    </Select>
    {failed && <p role="alert" className="inline-error">Delivery areas could not load. <Button type="button" variant="outline" size="sm" onClick={onRetry}>Retry areas</Button></p>}
  </div>;
}
