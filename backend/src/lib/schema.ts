import { Schema, type SchemaDefinition, type SchemaOptions } from "mongoose";

/** Every schema serialises as { id, ...fields } with snake_case fields and no _id/__v. */
const transform = (_doc: unknown, ret: Record<string, unknown>) => {
  if (ret._id !== undefined) { ret.id = String(ret._id); delete ret._id; }
  delete ret.__v; delete ret.password_hash;
  return ret;
};
export const makeSchema = (def: SchemaDefinition, opts: SchemaOptions = {}) =>
  new Schema(def, { timestamps: { createdAt: "created_at", updatedAt: "updated_at" }, toJSON: { transform }, toObject: { transform }, ...opts }) as unknown as Schema<any>; // documents are loosely typed on purpose; zod validates every input