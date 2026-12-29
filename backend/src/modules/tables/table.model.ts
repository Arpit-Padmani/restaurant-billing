import { model } from "mongoose";
import { makeSchema } from "../../lib/schema.js";

export const TableModel = model<any>("DiningTable", makeSchema({
  name: { type: String, required: true, unique: true, trim: true },
  capacity: { type: Number, required: true, min: 1, max: 20 },
  zone: { type: String, default: "" },
}), "dining_tables");
