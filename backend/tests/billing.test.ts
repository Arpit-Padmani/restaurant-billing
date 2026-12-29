import { describe, expect, it } from "vitest";
import { calculateBill, couponDiscount } from "../src/modules/invoices/billing.calculator.js";

describe("billing calculator", () => {
  it("matches the GST example from the brief", () => { const result = calculateBill(100000, { type: "percent", value: 10 }, 0, 5); expect(result.couponDiscount).toBe(10000); expect(result.cgst).toBe(2250); expect(result.sgst).toBe(2250); expect(result.grandTotal).toBe(94500); });
  it("caps a flat coupon at the subtotal", () => expect(couponDiscount({ type: "flat", value: 99999 }, 10000)).toBe(10000));
});

describe("billing edge cases", () => {
  it("rounds the total to the nearest rupee and reports round-off", () => { const r = calculateBill(12345, null, 0, 5); expect(r.grandTotal % 100).toBe(0); expect(r.grandTotal).toBe(12345 + r.cgst + r.sgst + r.roundOff); });
  it("rejects a manual discount above the post-coupon subtotal", () => expect(() => calculateBill(10000, { type: "flat", value: 4000 }, 7000, 5)).toThrow());
  it("zero tax", () => expect(calculateBill(10000, null, 0, 0).grandTotal).toBe(10000));
});
