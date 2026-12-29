import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/role.js";
import { route } from "../../lib/http.js";
import { isDay, istDay } from "../../lib/dates.js";
import { found, oid } from "../../lib/ids.js";
import { AppError } from "../../utils/app-error.js";
import { OrderModel, orderSubtotal } from "../orders/order.model.js";
import { CouponModel } from "./coupon.model.js";
import { couponProblem, couponStatus } from "./coupon.rules.js";

const day = z.string().refine(isDay, "Use a date like 2026-12-31");
const baseSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,20}$/, "3–20 letters or numbers"),
  type: z.enum(["flat", "percent"]), value: z.number().int().positive(),
  max_discount: z.number().int().positive().nullable().optional(), min_order_amount: z.number().int().min(0).default(0),
  valid_from: day, valid_to: day, usage_limit: z.number().int().min(1).default(1), is_active: z.boolean().default(true),
});
const refine = (b: { type?: string; value?: number; valid_from?: string; valid_to?: string; max_discount?: number | null }) => {
  if (b.type === "percent" && b.value !== undefined && b.value > 100) throw new AppError(422, "Percent can't be above 100.");
  if (b.type === "flat" && b.max_discount) throw new AppError(422, "Max discount only applies to percent coupons.");
  if (b.valid_from && b.valid_to && b.valid_to < b.valid_from) throw new AppError(422, "End date can't be before the start date.");
};
const withStatus = (c: InstanceType<typeof CouponModel>) => ({ ...c.toJSON(), status: couponStatus(c, istDay()) });

export const couponRoutes = Router();
couponRoutes.use(requireAuth);

// Coupons that currently fit an order's subtotal, shown as suggestions on the last billing step (Admin, Cashier).
couponRoutes.get("/eligible", requireRole("admin", "cashier"), route(async (req, res) => {
  const q = z.object({ order_id: z.string().min(1) }).parse(req.query);
  const order = found(await OrderModel.findById(oid(q.order_id, "Order")), "Order"); const subtotal = orderSubtotal(order); const today = istDay();
  res.json((await CouponModel.find().sort({ valid_to: 1 })).filter(c => !couponProblem(c, subtotal, today)));
}));

couponRoutes.get("/", requireRole("admin", "cashier"), route(async (_req, res) => res.json((await CouponModel.find().sort({ created_at: -1 })).map(withStatus))));
couponRoutes.post("/", requireRole("admin"), route(async (req, res) => {
  const b = baseSchema.parse(req.body); refine(b);
  res.status(201).json(withStatus(await CouponModel.create({ ...b, max_discount: b.max_discount ?? null })));
}));
couponRoutes.patch("/:id", requireRole("admin"), route(async (req, res) => {
  const b = baseSchema.partial().parse(req.body); const c = found(await CouponModel.findById(oid(String(req.params.id))), "Coupon");
  refine({ type: c.type, value: c.value, valid_from: c.valid_from, valid_to: c.valid_to, max_discount: c.max_discount, ...b });
  if (b.usage_limit !== undefined && b.usage_limit < c.used_count) throw new AppError(422, `Usage limit can't be below the ${c.used_count} uses so far.`);
  Object.assign(c, b); res.json(withStatus(await c.save()));
}));
couponRoutes.delete("/:id", requireRole("admin"), route(async (req, res) => {
  const c = found(await CouponModel.findById(oid(String(req.params.id))), "Coupon");
  if (c.used_count > 0) throw new AppError(409, `${c.code} has been used ${c.used_count}x and is kept for bill records. Deactivate it instead.`);
  await c.deleteOne(); res.status(204).end();
}));
