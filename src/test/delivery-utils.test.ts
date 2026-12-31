import { describe, expect, it } from "vitest";
import { deliveryMinimumError, distanceDeliveryFee, formatKilometres, orderMessageError } from "@/lib/delivery-utils";

describe("Distance delivery rules", () => {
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
  it("charges R9 for every kilometre of driving distance", () => {
    expect(distanceDeliveryFee(1000)).toBe(9);
    expect(distanceDeliveryFee(5000)).toBe(45);
    expect(distanceDeliveryFee(12345)).toBe(111.11);
    expect(distanceDeliveryFee(0)).toBe(0);
    expect(formatKilometres(12345)).toBe("12.3 km");
  });
});

describe("Private order message validation", () => {
  it("rejects blank or oversized messages and accepts trimmed text", () => {
    expect(orderMessageError("  ")).toBe("Enter a message.");
    expect(orderMessageError("x".repeat(1001))).toContain("1,000");
    expect(orderMessageError(" Please call at the gate. ")).toBe("");
  });
});
