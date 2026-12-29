import { model } from "mongoose";
import { makeSchema } from "../../lib/schema.js";

export const SettingModel = model<any>("Setting", makeSchema({
  key: { type: String, default: "main", unique: true },
  restaurant_name: { type: String, default: "Mirch & Masala" },
  branch: { type: String, default: "Main Branch" },
  address: { type: String, default: "" },
  phone: { type: String, default: "" },
  gstin: { type: String, default: "" },
  tax_rate: { type: Number, default: 5, min: 0, max: 28 },
  invoice_prefix: { type: String, default: "INV" },
  upi_id: { type: String, default: "" },
}), "settings");
