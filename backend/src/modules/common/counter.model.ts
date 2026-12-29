import { model, type ClientSession } from "mongoose";
import { makeSchema } from "../../lib/schema.js";

const CounterModel = model<any>("Counter", makeSchema({ _id: String, seq: { type: Number, default: 0 } }, { timestamps: false }));
/** Atomic, gap-free-on-commit counter. Inside a transaction a rollback also rolls the number back. */
export async function nextSeq(key: string, session?: ClientSession): Promise<number> {
  const doc = await CounterModel.findOneAndUpdate({ _id: key }, { $inc: { seq: 1 } }, { new: true, upsert: true, session });
  return doc!.seq;
}
