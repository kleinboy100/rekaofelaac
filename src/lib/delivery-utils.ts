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

export function deliveryMinimumError(subtotalCents: number, deliveryFee: number) {
  return deliveryFee > 50 && subtotalCents < 15000
    ? `This area requires at least R150.00 in meals. Add R${((15000 - subtotalCents) / 100).toFixed(2)} more before delivery.`
    : "";
}

export function orderMessageError(body: string) {
  const length = body.trim().length;
  return length < 1 ? "Enter a message." : length > 1000 ? "Keep your message within 1,000 characters." : "";
}
