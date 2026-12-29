import mongoose, { type ClientSession } from "mongoose";
import { env } from "../config/env.js";

/** Runs `fn` in a MongoDB transaction (retrying transient conflicts). Without a replica set, runs it plainly. */
export async function withTransaction<T>(fn: (session: ClientSession | undefined) => Promise<T>): Promise<T> {
  if (!env.USE_TRANSACTIONS) return fn(undefined);
  const session = await mongoose.startSession();
  try { let out!: T; await session.withTransaction(async () => { out = await fn(session); }); return out; }
  finally { await session.endSession(); }
}
