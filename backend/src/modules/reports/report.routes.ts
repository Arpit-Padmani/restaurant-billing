import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/role.js";
import { route } from "../../lib/http.js";
import { isDay, istDay, istRange } from "../../lib/dates.js";
import { AppError } from "../../utils/app-error.js";
import { InvoiceModel } from "../invoices/invoice.model.js";
import { OrderModel } from "../orders/order.model.js";

const rangeQ = z.object({ from: z.string().optional(), to: z.string().optional() });
function range(q: z.infer<typeof rangeQ>) {
  const from = q.from ?? istDay(); const to = q.to ?? from;
  if (!isDay(from) || !isDay(to)) throw new AppError(422, "Use dates like 2026-12-31");
  if (to < from) throw new AppError(422, "'to' can't be before 'from'");
  return { from, to, ...istRange(from, to) };
}

export const reportRoutes = Router();
reportRoutes.use(requireAuth, requireRole("admin"));

// Only paid bills count as sales. Void and unpaid bills are left out.
reportRoutes.get("/summary", route(async (req, res) => {
  const { from, to, start, end } = range(rangeQ.parse(req.query)); const match = { is_deleted: { $ne: true }, status: "paid", created_at: { $gte: start, $lt: end } };
  const [[tot], payments, top, daily, open] = await Promise.all([
    InvoiceModel.aggregate([{ $match: match }, { $group: { _id: null, sales: { $sum: "$grand_total" }, bill_count: { $sum: 1 } } }]),
    InvoiceModel.aggregate([{ $match: match }, { $unwind: "$payments" }, { $group: { _id: "$payments.mode", amount: { $sum: "$payments.amount" } } }]),
    InvoiceModel.aggregate([{ $match: match }, { $unwind: "$lines" }, { $group: { _id: "$lines.item_name", qty: { $sum: "$lines.qty" }, amount: { $sum: { $multiply: ["$lines.qty", "$lines.unit_price"] } } } }, { $sort: { qty: -1 } }, { $limit: 5 }]),
    InvoiceModel.aggregate([{ $match: match }, { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$created_at", timezone: "+05:30" } }, sales: { $sum: "$grand_total" }, bills: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    OrderModel.countDocuments({ is_deleted: { $ne: true }, status: { $in: ["open", "billed"] } }),
  ]);
  const sales = tot?.sales ?? 0; const bill_count = tot?.bill_count ?? 0;
  res.json({
    from, to, sales, bill_count, average_bill: bill_count ? Math.round(sales / bill_count) : 0, open_orders: open,
    payments: Object.fromEntries(["cash", "upi", "card"].map(m => [m, payments.find(p => p._id === m)?.amount ?? 0])),
    top_items: top.map(t => ({ name: t._id, qty: t.qty, amount: t.amount })), daily: daily.map(d => ({ date: d._id, sales: d.sales, bills: d.bills })),
  });
}));

const csv = (v: unknown) => { const s = String(v ?? ""); return /^[=+\-@]/.test(s) || /[",\n]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" : "") + s.replace(/"/g, '""')}"` : s; }; // quotes + blocks spreadsheet formula injection
reportRoutes.get("/export", route(async (req, res) => {
  const { from, to, start, end } = range(rangeQ.parse(req.query));
  const rows = await InvoiceModel.find({ is_deleted: { $ne: true }, created_at: { $gte: start, $lt: end } }).sort({ created_at: 1 });
  const head = ["Invoice", "Date", "Customer", "Phone", "Type", "Subtotal", "Coupon", "Discount", "Manual discount", "CGST", "SGST", "Round off", "Total", "Paid", "Status"];
  const r = (p: number) => (p / 100).toFixed(2);
  const lines = rows.map((i: any) => [i.invoice_no, i.created_at.toISOString(), i.customer_name, i.phone, i.type_label, r(i.subtotal!), i.coupon_code ?? "", r(i.coupon_discount!), r(i.manual_discount!), r(i.cgst!), r(i.sgst!), r(i.round_off!), r(i.grand_total!), r(i.payments.reduce((t: number, p: any) => t + p.amount, 0)), i.status].map(csv).join(","));
  res.setHeader("Content-Type", "text/csv; charset=utf-8"); res.setHeader("Content-Disposition", `attachment; filename="sales-${from}_${to}.csv"`);
  res.send([head.join(","), ...lines].join("\n"));
}));
