import { model, Schema } from "mongoose";
import { makeSchema } from "../../lib/schema.js";

export const KITCHEN_FLOW = ["pending", "preparing", "ready", "served"] as const;
export const DELIVERY_PLATFORMS = ["direct", "zomato", "swiggy", "other"] as const;
const itemSchema = makeSchema({
  menu_item_id: { type: Schema.Types.ObjectId, required: true },
  item_name: { type: String, required: true },
  unit_price: { type: Number, required: true },              // paise, copied at order time
  is_veg: { type: Boolean, default: true },
  qty: { type: Number, required: true, min: 1 },
  note: { type: String, default: "" },
  kitchen_status: { type: String, enum: [...KITCHEN_FLOW, "cancelled"], default: "pending" },
  cancel_reason: { type: String },
  sent_at: { type: Date, default: Date.now },
}, { timestamps: false });

const orderSchema = makeSchema({
  order_no: { type: Number, required: true, unique: true },
  type: { type: String, enum: ["dine_in", "takeaway", "delivery"], default: "dine_in" },
  delivery_platform: { type: String, enum: DELIVERY_PLATFORMS, default: "direct" },
  platform_order_id: { type: String, default: "" },
  table_id: { type: Schema.Types.ObjectId, ref: "DiningTable", default: null },
  customer_id: { type: Schema.Types.ObjectId, ref: "Customer", default: null },
  customer_name: { type: String, default: "" },
  phone: { type: String, default: "" },
  address: { type: String, default: "" },
  status: { type: String, enum: ["open", "billed", "paid", "cancelled"], default: "open", index: true },
  prev_status: { type: String, default: null },
  is_deleted: { type: Boolean, default: false, index: true },
  deleted_at: { type: Date, default: null },
  cancel_reason: { type: String },
  created_by: { type: Schema.Types.ObjectId, ref: "User" },
  created_by_name: { type: String, default: "" },
  items: [itemSchema],
});
// One active order per table.
orderSchema.index({ table_id: 1 }, { unique: true, partialFilterExpression: { table_id: { $type: "objectId" }, status: { $in: ["open", "billed"] } } });
export const OrderModel = model<any>("Order", orderSchema);

export type OrderDoc = InstanceType<typeof OrderModel>;
type Line = { kitchen_status?: string | null; qty: number; unit_price: number; [k: string]: any };
export const billableItems = (o: { items: Line[] }) => o.items.filter(i => i.kitchen_status !== "cancelled");
export const orderSubtotal = (o: { items: Line[] }) =>
  billableItems(o).reduce((t, i) => t + i.qty * i.unit_price, 0);
