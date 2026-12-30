import type { ClientSession } from "mongoose";
import { istDay, istRange, isDay } from "../../lib/dates.js";
import { found, oid } from "../../lib/ids.js";
import { emit } from "../../lib/realtime.js";
import { withTransaction } from "../../lib/tx.js";
import type { AuthUser } from "../../middleware/auth.js";
import { AppError } from "../../utils/app-error.js";
import { nextSeq } from "../common/counter.model.js";
import { CouponModel } from "../coupons/coupon.model.js";
import { couponProblem } from "../coupons/coupon.rules.js";
import { CustomerModel } from "../customers/customer.model.js";
import { OrderModel, billableItems, orderSubtotal } from "../orders/order.model.js";
import { getSettings } from "../settings/setting.service.js";
import { TableModel } from "../tables/table.model.js";
import { calculateBill } from "./billing.calculator.js";
import { InvoiceModel, amountPaid } from "./invoice.model.js";
import type { InvoiceRequest } from "./invoice.schema.js";

const TYPE_LABEL = { dine_in: "Dine-in", takeaway: "Takeaway", delivery: "Delivery" } as const;
const PLATFORM_LABEL = { direct: "", zomato: "Zomato", swiggy: "Swiggy", other: "Other" } as const;
const orderTypeLabel = (order: { type: string; delivery_platform?: string }) => {
  if (order.type === "delivery") {
    const plat = PLATFORM_LABEL[(order.delivery_platform ?? "direct") as keyof typeof PLATFORM_LABEL];
    return plat ? `Delivery · ${plat}` : "Delivery";
  }
  return TYPE_LABEL[order.type as keyof typeof TYPE_LABEL] ?? "Takeaway";
};
const s_ = (s?: ClientSession) => s ?? null;

/** Shared by preview and create: loads the order, validates the coupon and does the maths. The server alone calculates money. */
async function prepare(input: InvoiceRequest, session?: ClientSession) {
  const order = found(await OrderModel.findById(oid(input.order_id, "Order")).session(s_(session)), "Order");
  if (order.status !== "open") throw new AppError(400, order.status === "billed" ? "This order already has a bill." : `This order is ${order.status}.`);
  const subtotal = orderSubtotal(order);
  if (subtotal <= 0) throw new AppError(400, "There is nothing to bill yet.");
  const coupon = input.coupon_code ? await CouponModel.findOne({ code: input.coupon_code }).session(s_(session)) : null;
  if (input.coupon_code) { if (!coupon) throw new AppError(404, "Coupon code not found."); const why = couponProblem(coupon, subtotal, istDay()); if (why) throw new AppError(400, why); }
  const customerId = input.customer_id ?? order.customer_id?.toString() ?? null;
  const customer = customerId ? found(await CustomerModel.findById(oid(customerId, "Customer")).session(s_(session)), "Customer") : null;
  const settings = await getSettings();
  const bill = calculateBill(subtotal, coupon, input.manual_discount, settings.tax_rate);
  return { order, coupon, customer, settings, bill };
}

export async function previewInvoice(input: InvoiceRequest) {
  const { bill, coupon } = await prepare(input);
  return { ...bill, tax_rate: Number(bill.taxRate), coupon_code: coupon?.code ?? null, grand_total: bill.grandTotal, round_off: bill.roundOff, coupon_discount: bill.couponDiscount, manual_discount: bill.manualDiscount };
}

export async function createInvoice(input: InvoiceRequest, user: AuthUser) {
  const invoice = await withTransaction(async session => {
    const { order, coupon, customer, settings, bill } = await prepare(input, session);
    if (coupon) {
      // Re-check and count the use in one atomic update, so two cashiers can't both take the last use.
      const taken = await CouponModel.findOneAndUpdate({ _id: coupon._id, is_active: true, $expr: { $lt: ["$used_count", "$usage_limit"] } }, { $inc: { used_count: 1 } }, { session });
      if (!taken) throw new AppError(409, "This coupon was just used up.");
    }
    const table = order.table_id ? await TableModel.findById(order.table_id).session(s_(session)) : null;
    const year = new Date().getFullYear(); const seq = await nextSeq(`invoice-${year}`, session);
    const [inv] = await InvoiceModel.create([{
      invoice_no: `${settings.invoice_prefix}-${year}-${String(seq).padStart(6, "0")}`, order_id: order._id, order_no: order.order_no,
      customer_id: customer?._id ?? null, customer_name: customer?.name ?? order.customer_name, phone: customer?.phone ?? order.phone,
      coupon_id: coupon?._id ?? null, coupon_code: coupon?.code ?? null, type_label: orderTypeLabel(order), table_name: table?.name,
      lines: billableItems(order).map(i => ({ menu_item_id: i.menu_item_id, item_name: i.item_name, unit_price: i.unit_price, qty: i.qty, is_veg: i.is_veg, note: i.note })),
      subtotal: bill.subtotal, coupon_discount: bill.couponDiscount, manual_discount: bill.manualDiscount, tax_rate: settings.tax_rate,
      cgst: bill.cgst, sgst: bill.sgst, round_off: bill.roundOff, grand_total: bill.grandTotal, created_by: user.id,
    }], { session });
    order.status = "billed"; if (customer) order.customer_id = customer._id; await order.save({ session });
    return inv;
  });
  emit("tables:updated", {}); return invoice;
}

export async function addPayments(id: string, entries: { mode: "cash" | "upi" | "card"; amount: number; reference: string }[], user: AuthUser) {
  const invoice = await withTransaction(async session => {
    const inv = found(await InvoiceModel.findById(oid(id, "Invoice")).session(s_(session)), "Invoice");
    if (inv.status === "void") throw new AppError(400, "This bill is void.");
    if (inv.status === "paid") throw new AppError(400, "This bill is already paid.");
    const add = entries.reduce((t, p) => t + p.amount, 0); const balance = inv.grand_total! - amountPaid(inv);
    if (add > balance) throw new AppError(400, `Payment is ₹${(add - balance) / 100} more than the balance of ₹${balance / 100}.`);
    for (const p of entries) inv.payments.push({ ...p, received_by: user.id as never, paid_at: new Date() } as never);
    const fully = add === balance; inv.status = fully ? "paid" : "partial"; await inv.save({ session });
    if (fully) await OrderModel.updateOne({ _id: inv.order_id }, { status: "paid" }, { session }); // frees the table
    return inv;
  });
  if (invoice.status === "paid") emit("tables:updated", {}); return invoice;
}

/** Admin only. Never deletes: marks void, gives the coupon use back and reopens the order so it can be billed again. */
export async function voidInvoice(id: string, reason: string, user: AuthUser) {
  const invoice = await withTransaction(async session => {
    const inv = found(await InvoiceModel.findById(oid(id, "Invoice")).session(s_(session)), "Invoice");
    if (inv.status === "void") throw new AppError(400, "This bill is already void.");
    inv.status = "void"; inv.void_reason = reason; inv.voided_by = user.id as never; inv.voided_at = new Date(); await inv.save({ session });
    if (inv.coupon_id) await CouponModel.updateOne({ _id: inv.coupon_id, used_count: { $gt: 0 } }, { $inc: { used_count: -1 } }, { session });
    // The order can only reopen if its table wasn't taken meanwhile (the unique index would reject it).
    await OrderModel.updateOne({ _id: inv.order_id }, { status: "open" }, { session }).catch(e => { if (e?.code === 11000) throw new AppError(409, "That table now has another order. Free it before voiding this bill."); throw e; });
    return inv;
  });
  emit("tables:updated", {}); return invoice;
}

export async function listInvoices(q: { q?: string; status?: string; date?: string; from?: string; to?: string }) {
  const filter: Record<string, unknown> = { is_deleted: { $ne: true } };
  if (q.status === "unpaid") filter.status = { $in: ["unpaid", "partial"] }; else if (q.status) filter.status = q.status;
  const from = q.date ?? q.from; const to = q.date ?? q.to ?? from;
  if (from) { if (!isDay(from) || (to && !isDay(to))) throw new AppError(422, "Use dates like 2026-12-31"); const r = istRange(from, to ?? from); filter.created_at = { $gte: r.start, $lt: r.end }; }
  if (q.q?.trim()) { const t = q.q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); filter.$or = [{ invoice_no: { $regex: t, $options: "i" } }, { customer_name: { $regex: t, $options: "i" } }, { phone: { $regex: t.replace(/\D/g, "") || "^$" } }]; }
  return InvoiceModel.find(filter).sort({ created_at: -1 }).limit(500);
}
export const getInvoice = async (id: string) => found(await InvoiceModel.findById(oid(id, "Invoice")), "Invoice");
