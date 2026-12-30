import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/role.js";
import { route } from "../../lib/http.js";
import { found, oid } from "../../lib/ids.js";
import { AppError } from "../../utils/app-error.js";
import { InvoiceModel } from "../invoices/invoice.model.js";
import { OrderModel, orderSubtotal } from "../orders/order.model.js";
import { TableModel } from "./table.model.js";

const schema = z.object({ name: z.string().trim().min(1).max(20), capacity: z.number().int().min(1).max(20), zone: z.string().trim().max(40).default("") });

/** Table status is never stored: it comes from the table's active order (none = free, open, billed). */
export async function tablesWithStatus() {
  const [tables, orders] = await Promise.all([TableModel.find().sort({ name: 1 }), OrderModel.find({ is_deleted: { $ne: true }, status: { $in: ["open", "billed"] }, table_id: { $ne: null } })]);
  const invoices = await InvoiceModel.find({ is_deleted: { $ne: true }, order_id: { $in: orders.map(o => o._id) }, status: { $in: ["unpaid", "partial", "paid"] } });
  return tables.map(t => {
    const o = orders.find(x => String(x.table_id) === t.id && (x.status === "billed" || x.items.some((i: any) => i.kitchen_status !== "cancelled"))); const inv = o && invoices.find(i => String(i.order_id) === o.id);
    return {
      id: t.id, name: t.name, capacity: t.capacity, zone: t.zone, status: !o ? "free" : o.status === "billed" ? "billed" : "open",
      ...(o && { order_id: o.id, order_no: o.order_no, minutes: Math.max(0, Math.floor((Date.now() - o.created_at.getTime()) / 60000)), amount: inv ? inv.grand_total : orderSubtotal(o) }),
      ...(inv && { invoice_id: inv.id, invoice_no: inv.invoice_no }),
    };
  });
}

export const tableRoutes = Router();
tableRoutes.use(requireAuth);
tableRoutes.get("/", route(async (_req, res) => res.json(await tablesWithStatus())));
tableRoutes.post("/", requireRole("admin"), route(async (req, res) => res.status(201).json(await TableModel.create(schema.parse(req.body)))));
tableRoutes.patch("/:id", requireRole("admin"), route(async (req, res) => {
  const t = found(await TableModel.findById(oid(String(req.params.id))), "Table"); Object.assign(t, schema.partial().parse(req.body)); res.json(await t.save());
}));
tableRoutes.delete("/:id", requireRole("admin"), route(async (req, res) => {
  const t = found(await TableModel.findById(oid(String(req.params.id))), "Table");
  if (await OrderModel.exists({ is_deleted: { $ne: true }, table_id: t._id, status: { $in: ["open", "billed"] } })) throw new AppError(409, "This table has an open order. Finish or transfer it first.");
  await t.deleteOne(); res.status(204).end();
}));
