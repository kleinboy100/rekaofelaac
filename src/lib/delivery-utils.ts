export const DELIVERY_RATE_PER_KM = 9;

// R9 for every kilometre of driving distance, to the cent.
export function distanceDeliveryFee(distanceMeters: number) {
  return Math.round((distanceMeters * DELIVERY_RATE_PER_KM) / 10) / 100;
}

export function formatKilometres(distanceMeters: number) {
  return `${(distanceMeters / 1000).toFixed(1)} km`;
}

export function deliveryMinimumError(subtotalCents: number, deliveryFee: number) {
  return deliveryFee > 50 && subtotalCents < 15000
    ? `This address requires at least R150.00 in meals. Add R${((15000 - subtotalCents) / 100).toFixed(2)} more before delivery.`
    : "";
}

export function orderMessageError(body: string) {
  const length = body.trim().length;
  return length < 1 ? "Enter a message." : length > 1000 ? "Keep your message within 1,000 characters." : "";
}
