import type { Coupon } from "../data/types";

/** Half-up rounding for non-negative numbers, like the backend's ROUND_HALF_UP. */
const roundHalfUp = (x: number) => Math.floor(x + 0.5);

export function couponDiscount(coupon: Coupon | null | undefined, subtotal: number): number {
  if (!coupon) return 0;
  let d = coupon.type === "flat" ? coupon.value : roundHalfUp((subtotal * coupon.value) / 100);
  if (coupon.type === "percent" && coupon.maxDiscount != null) d = Math.min(d, coupon.maxDiscount);
  return Math.min(d, subtotal);
}

export type Bill = { subtotal: number; couponDiscount: number; manualDiscount: number; taxable: number; cgst: number; sgst: number; roundOff: number; grandTotal: number };

/** Spec 5.3. All values in paise; taxRate is a percentage (5 = 5%). */
export function calculate(subtotal: number, coupon: Coupon | null | undefined, manual: number, taxRate: number): Bill {
  const c = couponDiscount(coupon, subtotal);
  const m = Math.min(Math.max(0, manual), subtotal - c); // never above (subtotal - coupon)
  const taxable = subtotal - c - m;
  const half = roundHalfUp((taxable * taxRate) / 200);
  const gross = taxable + half * 2;
  const grandTotal = roundHalfUp(gross / 100) * 100;
  return { subtotal, couponDiscount: c, manualDiscount: m, taxable, cgst: half, sgst: half, roundOff: grandTotal - gross, grandTotal };
}

/** Spec 5.4: why a coupon can't be used, or null when it's valid. */
export function couponProblem(c: Coupon, subtotal: number, now = new Date()): string | null {
  const local = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  if (!c.active) return "This coupon is inactive.";
  if (local < c.validFrom || local > c.validTo) return `This coupon is valid ${c.validFrom} to ${c.validTo}.`;
  if (c.used >= c.usageLimit) return "This coupon has reached its usage limit.";
  if (subtotal < c.minOrder) return `Minimum order for this coupon is ₹${c.minOrder / 100}.`;
  return null;
}
