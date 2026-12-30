import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { route } from "../../lib/http.js";
import { TableModel } from "../tables/table.model.js";
import { OrderModel } from "../orders/order.model.js";

/** Live tickets: open orders that still have something to cook, oldest first. Each ticket's stage is its earliest unfinished line. */
export const kitchenRoutes = Router();
kitchenRoutes.use(requireAuth);
kitchenRoutes.get("/tickets", route(async (_req, res) => {
  const orders = await OrderModel.find({ is_deleted: { $ne: true }, status: { $in: ["open", "billed"] }, "items.kitchen_status": { $in: ["pending", "preparing", "ready"] } }).sort({ created_at: 1 });
  const tables = new Map((await TableModel.find({ _id: { $in: orders.map(o => o.table_id).filter(Boolean) } })).map(t => [t.id, t.name]));
  const rank = ["pending", "preparing", "ready"];
  res.json(orders.map(o => {
    const items = o.items.filter((i: any) => i.kitchen_status !== "cancelled");
    const live = items.filter((i: any) => i.kitchen_status !== "served");
    const stage = live.map((i: any) => i.kitchen_status as string).sort((a: string, b: string) => rank.indexOf(a) - rank.indexOf(b))[0] ?? "served";
    return { order_id: o.id, order_no: o.order_no, type: o.type, table_name: o.table_id ? tables.get(String(o.table_id)) : null, stage, created_at: o.created_at, items };
  }));
}));
