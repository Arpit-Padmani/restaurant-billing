export type CouponRuleInput = {
  is_active: boolean; valid_from: string; valid_to: string; used_count: number; usage_limit: number; min_order_amount: number;
};

/** Spec 5.4. Returns why a coupon can't be used, or null when it can. `today` is an IST date (YYYY-MM-DD). */
export function couponProblem(c: CouponRuleInput, subtotal: number, today: string): string | null {
  if (!c.is_active) return "This coupon is not active.";
  if (today < c.valid_from) return "This coupon is not valid yet.";
  if (today > c.valid_to) return "This coupon has expired.";
  if (c.used_count >= c.usage_limit) return "This coupon has been fully used.";
  if (subtotal < c.min_order_amount) return `Minimum order for this coupon is ₹${c.min_order_amount / 100}.`;
  return null;
}

export function couponStatus(c: CouponRuleInput, today: string) {
  if (!c.is_active) return "inactive";
  if (today > c.valid_to) return "expired";
  if (c.used_count >= c.usage_limit) return "used_up";
  if (today < c.valid_from) return "scheduled";
  return "active";
}
