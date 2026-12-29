export interface DeliveryZone {
  name: string;
  fee: number;
  search_terms: string[];
}

export function suggestDeliveryZones(zones: DeliveryZone[], address: string) {
  const term = address.trim().toLowerCase();
  if (!term) return zones;
  const words = term.split(/[\s,]+/).filter((word) => word.length >= 2);
  return zones.filter((zone) => zone.name.toLowerCase().includes(term)
    || zone.search_terms.some((alias) => alias.includes(term) || words.some((word) => alias.includes(word))));
}

export function completeDeliveryAddress(address: string, zone: DeliveryZone) {
  const parts = address.split(",").map((part) => part.trim()).filter(Boolean);
  const last = parts.at(-1)?.toLowerCase() ?? "";
  if (zone.search_terms.some((term) => term === last) || last === zone.name.toLowerCase()) return address.trim();
  if (last.length >= 2 && zone.search_terms.some((term) => term.startsWith(last))) parts.pop();
  return [...parts, zone.name].join(", ");
}

export function deliveryMinimumError(subtotalCents: number, deliveryFee: number) {
  return deliveryFee > 50 && subtotalCents < 15000
    ? `This area requires at least R150.00 in meals. Add R${((15000 - subtotalCents) / 100).toFixed(2)} more before delivery.`
    : "";
}

export function orderMessageError(body: string) {
  const length = body.trim().length;
  return length < 1 ? "Enter a message." : length > 1000 ? "Keep your message within 1,000 characters." : "";
}
