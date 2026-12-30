import type { ClientSession } from "mongoose";
import { Types } from "mongoose";
import { z } from "zod";
import { emit } from "../../lib/realtime.js";
import { found, oid } from "../../lib/ids.js";
import { withTransaction } from "../../lib/tx.js";
import type { AuthUser } from "../../middleware/auth.js";
import { AppError } from "../../utils/app-error.js";
import { nextSeq } from "../common/counter.model.js";
import { CustomerModel } from "../customers/customer.model.js";
import { InvoiceModel } from "../invoices/invoice.model.js";
import { MenuItemModel } from "../menu/menu.model.js";
import { TableModel } from "../tables/table.model.js";
import { DELIVERY_PLATFORMS, KITCHEN_FLOW, OrderModel, type OrderDoc } from "./order.model.js";

const itemInputSchema = z.object({
  menu_item_id: z.string(),
  qty: z.number().int().min(1).max(99),
  note: z.string().trim().max(120).default(""),
});
export const createOrderSchema = z.object({
  type: z.enum(["dine_in", "takeaway", "delivery"]).default("dine_in"),
  delivery_platform: z.enum(DELIVERY_PLATFORMS).default("direct"),
  platform_order_id: z.string().trim().max(40).default(""),
  table_id: z.string().nullable().optional(), customer_id: z.string().nullable().optional(),
  customer_name: z.string().trim().max(80).default(""), phone: z.string().trim().max(20).default(""), address: z.string().trim().max(200).default(""),
  items: z.array(itemInputSchema).min(1, "Add at least 1 menu item to create an order."),
});
export const addItemsSchema = z.object({ items: z.array(itemInputSchema).min(1) });
export const patchItemSchema = z.object({
  qty: z.number().int().min(1).max(99).optional(), note: z.string().trim().max(120).optional(),
  kitchen_status: z.enum(["preparing", "ready", "served"]).optional(), cancel: z.boolean().optional(), cancel_reason: z.string().trim().max(200).optional(),
});

const ticketPayload = (o: OrderDoc) => ({ order_id: o.id, order_no: o.order_no });
export const changed = (o: OrderDoc, extra: Record<string, unknown> = {}) => emit("kitchen:updated", { ...ticketPayload(o), ...extra });

function assertEditable(o: OrderDoc) { if (o.status !== "open") throw new AppError(400, o.status === "billed" ? "This order is billed. Void the bill to change it." : `This order is ${o.status}.`); }

async function resolveOrderItems(lines: z.infer<typeof itemInputSchema>[]) {
  const ids = [...new Set(lines.map(i => i.menu_item_id))];
  const menu = await MenuItemModel.find({ _id: { $in: ids.map(i => oid(i, "Menu item")) } });
  const now = new Date();
  return lines.map(line => {
    const m = menu.find(x => x.id === line.menu_item_id);
    if (!m) throw new AppError(404, "Menu item not found");
    if (!m.is_available) throw new AppError(400, `${m.name} is not available right now.`);
    return { menu_item_id: m._id, item_name: m.name, unit_price: m.price, is_veg: m.is_veg, qty: line.qty, note: line.note, kitchen_status: "pending", sent_at: now };
  });
}

export async function createOrder(input: z.infer<typeof createOrderSchema>, user: AuthUser) {
  if (input.type === "dine_in" && !input.table_id) throw new AppError(422, "Choose a table for a dine-in order.");
  if (!input.items?.length) throw new AppError(422, "Add at least 1 menu item to create an order.");
  const table = input.type === "dine_in" ? found(await TableModel.findById(oid(input.table_id, "Table")), "Table") : null;
  if (input.customer_id) found(await CustomerModel.findById(oid(input.customer_id, "Customer")), "Customer");
  const resolvedItems = await resolveOrderItems(input.items);
  // If a table has an open order with zero live (non-cancelled) items, close it so a fresh order can be created cleanly.
  if (table) {
    const existingOpen = await OrderModel.findOne({ is_deleted: { $ne: true }, table_id: table._id, status: "open" });
    if (existingOpen && !existingOpen.items.some((i: any) => i.kitchen_status !== "cancelled")) {
      existingOpen.status = "cancelled";
      existingOpen.cancel_reason = existingOpen.cancel_reason || "All items cancelled";
      await existingOpen.save();
    }
  }
  const order = await withTransaction(async s => {
    // The unique partial index on table_id makes a second active order on one table a 409.
    const { items: _rawItems, ...rest } = input;
    const [o] = await OrderModel.create([{ ...rest, items: resolvedItems, table_id: table?._id ?? null, customer_id: input.customer_id ?? null, order_no: await nextSeq("order", s), created_by: user.id, created_by_name: user.name }], { session: s });
    return o;
  });
  emit("tables:updated", { table_id: table?.id });
  changed(order, { kind: "items_added" });
  return order;
}

export async function addItems(orderId: string, input: z.infer<typeof addItemsSchema>) {
  const order = found(await OrderModel.findById(oid(orderId, "Order")), "Order"); assertEditable(order);
  const ids = [...new Set(input.items.map(i => i.menu_item_id))]; const menu = await MenuItemModel.find({ _id: { $in: ids.map(i => oid(i, "Menu item")) } });
  for (const line of input.items) {
    const m = menu.find(x => x.id === line.menu_item_id); if (!m) throw new AppError(404, "Menu item not found");
    if (!m.is_available) throw new AppError(400, `${m.name} is not available right now.`);
    const same = order.items.find((i: any) => String(i.menu_item_id) === m.id && i.kitchen_status === "pending" && (i.note ?? "") === line.note);
    if (same) same.qty += line.qty; // still waiting in the kitchen: just add to that line
    else order.items.push({ menu_item_id: m._id, item_name: m.name, unit_price: m.price, is_veg: m.is_veg, qty: line.qty, note: line.note, kitchen_status: "pending", sent_at: new Date() } as never);
  }
  await order.save(); changed(order, { kind: "items_added" }); return order;
}

/** Edit, advance or cancel one line. Rules: spec 5.1 (pending lines are free to change; once started only Admin cancels, with a reason). */
export async function updateItem(itemId: string, input: z.infer<typeof patchItemSchema>, user: AuthUser) {
  const order = found(await OrderModel.findOne({ "items._id": oid(itemId, "Item") }), "Order item"); const item = found(order.items.id(itemId), "Order item");
  const status = item.kitchen_status as string; const wantsEdit = input.qty !== undefined || input.note !== undefined;
  if (item.kitchen_status === "cancelled") throw new AppError(400, "This item is already cancelled.");

  if (input.cancel) {
    assertEditable(order);
    if (status === "pending") { order.items.pull(item._id); }             // not started: simply removed
    else {
      if (user.role !== "admin") throw new AppError(403, "Only an Admin can cancel an item the kitchen has started.");
      if (!input.cancel_reason) throw new AppError(422, "Enter a reason for cancelling.");
      item.kitchen_status = "cancelled"; item.cancel_reason = input.cancel_reason;
    }
    if (!order.items.some((i: any) => i.kitchen_status !== "cancelled")) {
      order.status = "cancelled";
      order.cancel_reason = order.cancel_reason || input.cancel_reason || "All items cancelled";
    }
  } else if (wantsEdit) {
    assertEditable(order);
    if (status !== "pending") throw new AppError(400, "The kitchen has started this item, so it can't be edited.");
    if (user.role === "kitchen") throw new AppError(403, "You don't have permission to do this");
    if (input.qty !== undefined) item.qty = input.qty;
    if (input.note !== undefined) item.note = input.note;
  } else if (input.kitchen_status) {
    const from = KITCHEN_FLOW.indexOf(status as never); const to = KITCHEN_FLOW.indexOf(input.kitchen_status);
    if (to !== from + 1) throw new AppError(400, `An item can't go from ${status} to ${input.kitchen_status}.`);
    if (input.kitchen_status !== "served" && !["admin", "kitchen"].includes(user.role)) throw new AppError(403, "Only the kitchen can start or finish an item.");
    if (order.status === "cancelled") throw new AppError(400, "This order is cancelled.");
    item.kitchen_status = input.kitchen_status;
  } else throw new AppError(422, "Nothing to change.");
  await order.save(); changed(order, { kind: "item_updated", item_id: itemId }); return order;
}

export async function transferOrder(orderId: string, toTableId: string) {
  return withTransaction(async s => {
    const order = found(await OrderModel.findById(oid(orderId, "Order")).session(s ?? null), "Order");
    if (order.type !== "dine_in") throw new AppError(400, "Only dine-in orders have a table.");
    if (order.status !== "open" && order.status !== "billed") throw new AppError(400, `This order is ${order.status}.`);
    const to = found(await TableModel.findById(oid(toTableId, "Table")).session(s ?? null), "Table");
    if (String(order.table_id) === to.id) throw new AppError(400, "The order is already on that table.");
    if (await OrderModel.exists({ is_deleted: { $ne: true }, table_id: to._id, status: { $in: ["open", "billed"] } }).session(s ?? null)) throw new AppError(409, `${to.name} is not free.`);
    order.table_id = to._id; await order.save({ session: s });
    await InvoiceModel.updateMany({ order_id: order._id, status: { $in: ["unpaid", "partial"] } }, { table_name: to.name }, { session: s }); // keep the unpaid bill's table in step
    emit("tables:updated", {}); changed(order, { kind: "transferred" }); return order;
  });
}

export async function cancelOrder(orderId: string, reason: string | undefined, user: AuthUser) {
  const order = found(await OrderModel.findById(oid(orderId, "Order")), "Order"); assertEditable(order);
  const started = order.items.some((i: any) => i.kitchen_status && !["pending", "cancelled"].includes(i.kitchen_status));
  if (started) { if (user.role !== "admin") throw new AppError(403, "The kitchen has started this order. Only an Admin can cancel it."); if (!reason) throw new AppError(422, "Enter a reason for cancelling."); }
  order.status = "cancelled"; order.cancel_reason = reason; await order.save();
  emit("tables:updated", {}); changed(order, { kind: "cancelled" }); return order;
}

export async function setOrderCustomer(orderId: string, body: { type?: "dine_in" | "takeaway" | "delivery"; delivery_platform?: (typeof DELIVERY_PLATFORMS)[number]; platform_order_id?: string; table_id?: string | null; customer_id?: string | null; customer_name?: string; phone?: string; address?: string }) {
  const order = found(await OrderModel.findById(oid(orderId, "Order")), "Order"); assertEditable(order);
  if (body.type && body.type !== order.type) {
    if (body.type === "dine_in") { if (!body.table_id) throw new AppError(422, "Choose a table for a dine-in order."); order.table_id = found(await TableModel.findById(oid(body.table_id, "Table")), "Table")._id; }
    else order.table_id = null;
    order.type = body.type;
  }
  if (body.customer_id) found(await CustomerModel.findById(oid(body.customer_id, "Customer")), "Customer");
  if (body.customer_id !== undefined) order.customer_id = body.customer_id ? new Types.ObjectId(body.customer_id) : null;
  for (const k of ["customer_name", "phone", "address", "delivery_platform", "platform_order_id"] as const) if (body[k] !== undefined) order[k] = body[k]!;
  return order.save();
}
export type { ClientSession };
