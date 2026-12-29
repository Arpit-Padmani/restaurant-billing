import { model, Schema } from "mongoose";
import { makeSchema } from "../../lib/schema.js";

export const CategoryModel = model<any>("Category", makeSchema({
  name: { type: String, required: true, unique: true, trim: true },
  sort_order: { type: Number, default: 0 },
}));
export const MenuItemModel = model<any>("MenuItem", makeSchema({
  category_id: { type: Schema.Types.ObjectId, ref: "Category", required: true, index: true },
  name: { type: String, required: true, trim: true },
  description: { type: String, default: "" },
  price: { type: Number, required: true, min: 1 },          // paise
  is_veg: { type: Boolean, default: true },
  is_available: { type: Boolean, default: true },
}));
