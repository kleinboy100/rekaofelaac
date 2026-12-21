export interface CartPriceRow {
  id: string;
  price: number;
  is_available: boolean;
}

export interface CartSummary {
  itemCount: number;
  totalCents: number;
}

export function calculateCheckoutTotalCents(
  subtotalCents: number,
  fulfillment: "delivery" | "collection",
  deliveryFeeCents: number,
) {
  const subtotal = Number.isFinite(subtotalCents) ? Math.max(0, Math.round(subtotalCents)) : 0;
  const fee = fulfillment === "delivery" && subtotal > 0 && Number.isFinite(deliveryFeeCents)
    ? Math.max(0, Math.round(deliveryFeeCents))
    : 0;
  return subtotal + fee;
}

export function calculateCartSummary(
  menu: CartPriceRow[],
  quantities: Record<string, number>,
): CartSummary {
  let itemCount = 0;
  let totalCents = 0;

  for (const [itemId, quantity] of Object.entries(quantities)) {
    const item = menu.find((entry) => entry.id === itemId && entry.is_available);
    if (!item || !Number.isInteger(quantity) || quantity <= 0 || !Number.isFinite(item.price)) {
      continue;
    }

    const lineQuantity = Math.min(quantity, 99);
    itemCount += lineQuantity;
    totalCents += Math.round(item.price * 100) * lineQuantity;
  }

  return { itemCount, totalCents };
}