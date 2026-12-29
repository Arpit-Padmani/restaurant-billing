import { describe, expect, it } from "vitest";
import { couponDiscount } from "../src/modules/invoices/billing.calculator.js";
import { couponProblem, couponStatus } from "../src/modules/coupons/coupon.rules.js";

const base = { is_active: true, valid_from: "2026-01-01", valid_to: "2026-12-31", used_count: 0, usage_limit: 1, min_order_amount: 10000 };
describe("coupon discount", () => {
  it("respects max discount for percent coupons", () => expect(couponDiscount({ type: "percent", value: 20, maxDiscount: 5000 }, 50000)).toBe(5000));
  it("never exceeds the subtotal", () => expect(couponDiscount({ type: "flat", value: 99999 }, 10000)).toBe(10000));
});
describe("coupon rules (spec 5.4, not customer-specific)", () => {
  const today = "2026-06-01";
  it("accepts a valid coupon", () => expect(couponProblem(base, 20000, today)).toBeNull());
  it("rejects inactive, early, expired, used up and below-minimum", () => {
    expect(couponProblem({ ...base, is_active: false }, 20000, today)).toMatch(/not active/);
    expect(couponProblem(base, 20000, "2025-12-31")).toMatch(/not valid yet/);
    expect(couponProblem(base, 20000, "2027-01-01")).toMatch(/expired/);
    expect(couponProblem({ ...base, used_count: 1 }, 20000, today)).toMatch(/fully used/);
    expect(couponProblem(base, 9999, today)).toMatch(/Minimum order/);
  });
  it("derives a display status", () => {
    expect(couponStatus(base, today)).toBe("active"); expect(couponStatus({ ...base, used_count: 1 }, today)).toBe("used_up"); expect(couponStatus(base, "2027-02-01")).toBe("expired");
  });
});
