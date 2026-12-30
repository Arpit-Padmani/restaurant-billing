import { model, Schema } from "mongoose";
import { makeSchema } from "../../lib/schema.js";

const payment = makeSchema({
  mode: { type: String, enum: ["cash", "upi", "card"], required: true },
  amount: { type: Number, required: true, min: 1 },
  reference: { type: String, default: "" },
  received_by: { type: Schema.Types.ObjectId, ref: "User" },
  paid_at: { type: Date, default: Date.now },
}, { timestamps: false, _id: false });
// Copy of what was ordered, so old bills never change when the menu does.
const line = makeSchema({ menu_item_id: Schema.Types.ObjectId, item_name: String, unit_price: Number, qty: Number, is_veg: Boolean, note: String }, { timestamps: false, _id: false });

const invoiceSchema = makeSchema({
  invoice_no: { type: String, required: true, unique: true },
  order_id: { type: Schema.Types.ObjectId, ref: "Order", required: true },
  order_no: Number,
  customer_id: { type: Schema.Types.ObjectId, ref: "Customer", default: null },
  customer_name: { type: String, default: "" },
  phone: { type: String, default: "" },
  coupon_id: { type: Schema.Types.ObjectId, ref: "Coupon", default: null },
  coupon_code: { type: String, default: null },
  type_label: String,
  table_name: String,
  lines: [line],
  subtotal: Number, coupon_discount: Number, manual_discount: Number,
  tax_rate: Number, cgst: Number, sgst: Number, round_off: Number, grand_total: Number,
  status: { type: String, enum: ["unpaid", "partial", "paid", "void"], default: "unpaid", index: true },
  prev_status: { type: String, default: null },
  is_deleted: { type: Boolean, default: false, index: true },
  deleted_at: { type: Date, default: null },
  payments: [payment],
  void_reason: String, voided_by: { type: Schema.Types.ObjectId, ref: "User" }, voided_at: Date,
  created_by: { type: Schema.Types.ObjectId, ref: "User" },
});
invoiceSchema.index({ created_at: -1 });
// One non-void invoice per order.
invoiceSchema.index({ order_id: 1 }, { unique: true, partialFilterExpression: { status: { $in: ["unpaid", "partial", "paid"] } } });
export const InvoiceModel = model<any>("Invoice", invoiceSchema);
export const amountPaid = (inv: { payments: { amount: number }[] }) => inv.payments.reduce((t, p) => t + p.amount, 0);
