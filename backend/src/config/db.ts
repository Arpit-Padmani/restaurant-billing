import mongoose from "mongoose";
import { env } from "./env.js";

let connectPromise: Promise<typeof mongoose> | null = null;

export async function connectDatabase() {
  if (mongoose.connection.readyState === 1) return;
  if (!connectPromise) {
    connectPromise = mongoose.connect(env.MONGODB_URI).then((m) => {
      console.log("MongoDB connected");
      return m;
    }).catch((err) => {
      connectPromise = null;
      throw err;
    });
  }
  await connectPromise;
}

export async function disconnectDatabase() {
  connectPromise = null;
  await mongoose.disconnect();
}
