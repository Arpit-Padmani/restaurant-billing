import { model } from "mongoose";
import { makeSchema } from "../../lib/schema.js";

const userSchema = makeSchema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password_hash: { type: String, required: true },
  role: { type: String, enum: ["admin", "cashier", "waiter", "kitchen"], required: true },
  is_active: { type: Boolean, default: true },
});
export const UserModel = model<any>("User", userSchema);
