import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/role.js";
import { route } from "../../lib/http.js";
import { found, oid } from "../../lib/ids.js";
import { AppError } from "../../utils/app-error.js";
import { InvoiceModel } from "../invoices/invoice.model.js";
import { OrderModel } from "../orders/order.model.js";
import { CustomerModel } from "./customer.model.js";

/** Phones are stored as the last 10 digits, so "98450 67890" and "+91 9845067890" match. */
const phone = z.string().transform(s => s.replace(/\D/g, "").slice(-10)).refine(s => s.length === 10, "Phone must be 10 digits");
const schema = z.object({ name: z.string().trim().min(1).max(80), phone, email: z.union([z.literal(""), z.string().trim().email()]).default(""), notes: z.string().trim().max(300).default("") });
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** visits / spend / last visit come from paid invoices, never stored, so they can't drift. */
async function stats(ids: unknown[]) {
  const rows = await InvoiceModel.aggregate([{ $match: { is_deleted: { $ne: true }, customer_id: { $in: ids }, status: "paid" } }, { $group: { _id: "$customer_id", visits: { $sum: 1 }, total_spend: { $sum: "$grand_total" }, last_visit: { $max: "$created_at" } } }]);
  return new Map(rows.map(r => [String(r._id), r]));
}
const decorate = (c: InstanceType<typeof CustomerModel>, s?: { visits: number; total_spend: number; last_visit: Date }) => ({ ...c.toJSON(), visits: s?.visits ?? 0, total_spend: s?.total_spend ?? 0, last_visit: s?.last_visit ?? null });

export const customerRoutes = Router();
customerRoutes.use(requireAuth);
customerRoutes.get("/", requireRole("admin", "cashier", "waiter"), route(async (req, res) => {
  const q = z.object({ q: z.string().optional(), phone: z.string().optional() }).parse(req.query);
  const filter: Record<string, unknown> = {};
  if (q.phone) filter.phone = q.phone.replace(/\D/g, "").slice(-10);
  else if (q.q?.trim()) { const t = esc(q.q.trim()); filter.$or = [{ name: { $regex: t, $options: "i" } }, { phone: { $regex: t.replace(/\D/g, "") || "^$" } }]; }
  const list = await CustomerModel.find(filter).sort({ name: 1 }).limit(200); const s = await stats(list.map(c => c._id));
  res.json(list.map(c => decorate(c, s.get(c.id))));
}));
customerRoutes.get("/:id", requireRole("admin", "cashier", "waiter"), route(async (req, res) => {
  const c = found(await CustomerModel.findById(oid(String(req.params.id))), "Customer"); res.json(decorate(c, (await stats([c._id])).get(c.id)));
}));
customerRoutes.get("/:id/history", requireRole("admin", "cashier"), route(async (req, res) => {
  const c = found(await CustomerModel.findById(oid(String(req.params.id))), "Customer");
  const [visits, s] = await Promise.all([InvoiceModel.find({ is_deleted: { $ne: true }, customer_id: c._id, status: "paid" }).sort({ created_at: -1 }).limit(100), stats([c._id])]);
  const st = s.get(c.id); res.json({ customer: decorate(c, st), average_bill: st ? Math.round(st.total_spend / st.visits) : 0, visits });
}));
customerRoutes.post("/", requireRole("admin", "cashier", "waiter"), route(async (req, res) => res.status(201).json(decorate(await CustomerModel.create(schema.parse(req.body))))));
customerRoutes.patch("/:id", requireRole("admin", "cashier"), route(async (req, res) => {
  const c = found(await CustomerModel.findById(oid(String(req.params.id))), "Customer"); Object.assign(c, schema.partial().parse(req.body)); res.json(decorate(await c.save(), (await stats([c._id])).get(c.id)));
}));
customerRoutes.delete("/:id", requireRole("admin"), route(async (req, res) => {
  const c = found(await CustomerModel.findById(oid(String(req.params.id))), "Customer");
  if ((await InvoiceModel.exists({ is_deleted: { $ne: true }, customer_id: c._id })) || (await OrderModel.exists({ is_deleted: { $ne: true }, customer_id: c._id, status: { $ne: "cancelled" } }))) throw new AppError(409, "This customer has orders or bills, so they can't be deleted.");
  await c.deleteOne(); res.status(204).end();
}));
