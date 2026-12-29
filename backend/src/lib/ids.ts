import mongoose from "mongoose";
import { AppError } from "../utils/app-error.js";

export const oid = (id: unknown, what = "id") => {
  if (typeof id !== "string" || !mongoose.isValidObjectId(id)) throw new AppError(404, `${what} not found`);
  return new mongoose.Types.ObjectId(id);
};
export const found = <T>(doc: T, what: string): NonNullable<T> => { if (!doc) throw new AppError(404, `${what} not found`); return doc as NonNullable<T>; };
