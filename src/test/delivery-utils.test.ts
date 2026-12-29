import { describe, expect, it } from "vitest";
import { completeDeliveryAddress, deliveryMinimumError, suggestDeliveryZones, orderMessageError } from "@/lib/delivery-utils";

describe("Area delivery rules", () => {
  it("requires a R150 meal subtotal only when delivery is above R50", () => {
    expect(deliveryMinimumError(14999, 65)).toContain("R150.00");
    expect(deliveryMinimumError(15000, 65)).toBe("");
    expect(deliveryMinimumError(10000, 50)).toBe("");
    expect(deliveryMinimumError(10000, 35)).toBe("");
    expect(deliveryMinimumError(10000, 45)).toBe("");
  });
  it.each([65, 85, 95, 110])("does not count the R%s delivery fee towards the minimum", (fee) => {
    expect(deliveryMinimumError(14900, fee)).not.toBe("");
    expect(deliveryMinimumError(15000, fee)).toBe("");
  });
  it("completes an area without keeping the unfinished name in the address", () => {
    const zone = { name: "Flamwood", fee: 35, search_terms: ["flamwood"] };
    expect(completeDeliveryAddress("12 Main Road, flam", zone)).toBe("12 Main Road, Flamwood");
    expect(completeDeliveryAddress("Flam", zone)).toBe("Flamwood");
    expect(completeDeliveryAddress("12 Main Road, Flamwood", zone)).toBe("12 Main Road, Flamwood");
    expect(completeDeliveryAddress("12 Main Road", zone)).toBe("12 Main Road, Flamwood");
  });
  it("suggests supported areas from partial address input, including Khuma", () => {
    const zones = [
      { name: "Flamwood", fee: 35, search_terms: ["flamwood"] },
      { name: "Stilfontein (Town & Khuma turn-off)", fee: 65, search_terms: ["stilfontein", "khuma"] },
    ];
    expect(suggestDeliveryZones(zones, "12 Main Street, flam")).toEqual([zones[0]]);
    expect(suggestDeliveryZones(zones, "Khuma")).toEqual([zones[1]]);
    expect(suggestDeliveryZones(zones, "unlisted")).toEqual([]);
  });
});

describe("Private order message validation", () => {
  it("rejects blank or oversized messages and accepts trimmed text", () => {
    expect(orderMessageError("  ")).toBe("Enter a message.");
    expect(orderMessageError("x".repeat(1001))).toContain("1,000");
    expect(orderMessageError(" Please call at the gate. ")).toBe("");
  });
});
