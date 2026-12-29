import { model } from "mongoose";
import { makeSchema } from "../../lib/schema.js";

/** valid_from / valid_to are IST calendar dates (YYYY-MM-DD). flat `value` is paise; percent `value` is the percentage. */
export const CouponModel = model<any>("Coupon", makeSchema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true },
  type: { type: String, enum: ["flat", "percent"], required: true },
  value: { type: Number, required: true, min: 1 },
  max_discount: { type: Number, default: null },
  min_order_amount: { type: Number, default: 0 },
  valid_from: { type: String, required: true },
  valid_to: { type: String, required: true },
  usage_limit: { type: Number, required: true, min: 1 },
  used_count: { type: Number, default: 0, min: 0 },
  is_active: { type: Boolean, default: true },
}));
