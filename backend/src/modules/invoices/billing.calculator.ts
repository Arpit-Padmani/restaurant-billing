import { AppError } from "../../utils/app-error.js";

export type Coupon = { type: "flat" | "percent"; value: number; maxDiscount?: number | null };
const roundHalfUp = (value: number) => Math.floor(value + 0.5);
export function couponDiscount(coupon: Coupon | null, subtotal: number) {
  if (!coupon) return 0;
  let discount = coupon.type === "flat" ? coupon.value : roundHalfUp(subtotal * coupon.value / 100);
  if (coupon.type === "percent" && coupon.maxDiscount != null) discount = Math.min(discount, coupon.maxDiscount);
  return Math.min(discount, subtotal);
}
export function calculateBill(subtotal: number, coupon: Coupon | null, manualDiscount: number, taxRate: number) {
  const couponAmount = couponDiscount(coupon, subtotal);
  if (manualDiscount < 0 || manualDiscount > subtotal - couponAmount) throw new AppError(400, "Invalid manual discount");
  const taxable = subtotal - couponAmount - manualDiscount;
  const halfTax = roundHalfUp(taxable * taxRate / 200);
  const gross = taxable + halfTax * 2;
  const grandTotal = roundHalfUp(gross / 100) * 100;
  return { subtotal, couponDiscount: couponAmount, manualDiscount, taxable, taxRate: String(taxRate), cgst: halfTax, sgst: halfTax, roundOff: grandTotal - gross, grandTotal };
}
