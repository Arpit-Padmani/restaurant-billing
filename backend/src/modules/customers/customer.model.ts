import { model } from "mongoose";
import { makeSchema } from "../../lib/schema.js";

export const CustomerModel = model<any>("Customer", makeSchema({
  name: { type: String, required: true, trim: true },
  phone: { type: String, required: true, unique: true, match: /^\d{10}$/ },
  email: { type: String, default: "", trim: true, lowercase: true },
  notes: { type: String, default: "" },
}));
