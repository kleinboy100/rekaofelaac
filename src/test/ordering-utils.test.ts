import { describe, expect, it } from "vitest";

import { calculateCartSummary, calculateCheckoutTotalCents } from "@/lib/ordering-utils";

describe("calculateCartSummary", () => {
  it("calculates item counts and totals in exact currency cents", () => {
    const menu = [
      { id: "platter", price: 356.9, is_available: true },
      { id: "mogodu", price: 136.4, is_available: true },
      { id: "chicken", price: 131.15, is_available: true },
      { id: "shank", price: 230.9, is_available: true },
      { id: "steak", price: 188.9, is_available: true },
      { id: "burger", price: 209.9, is_available: true },
    ];

    expect(
      calculateCartSummary(menu, {
        platter: 1,
        mogodu: 1,
        chicken: 1,
        shank: 1,
        steak: 1,
        burger: 1,
      }),
    ).toEqual({ itemCount: 6, totalCents: 125415 });
  });

  it("ignores unavailable, invalid, unknown, and zero-quantity entries", () => {
    expect(
      calculateCartSummary(
        [
          { id: "meal", price: 10, is_available: true },
          { id: "hidden", price: 5, is_available: false },
        ],
        { meal: 2, hidden: 1, missing: 2, zero: 0, negative: -1 },
      ),
    ).toEqual({ itemCount: 2, totalCents: 2000 });
  });

  it("adds the selected area fee only for delivery checkout", () => {
    expect(calculateCheckoutTotalCents(35690, "delivery", 3500)).toBe(39190);
    expect(calculateCheckoutTotalCents(35690, "collection", 3500)).toBe(35690);
    expect(calculateCheckoutTotalCents(0, "delivery", 3500)).toBe(0);
    expect(calculateCheckoutTotalCents(15000, "delivery", 4500)).toBe(19500);
    expect(calculateCheckoutTotalCents(15000, "delivery", 6500)).toBe(21500);
    expect(calculateCheckoutTotalCents(15000, "delivery", 8500)).toBe(23500);
    expect(calculateCheckoutTotalCents(15000, "delivery", 9500)).toBe(24500);
    expect(calculateCheckoutTotalCents(15000, "delivery", 11000)).toBe(26000);
  });
});