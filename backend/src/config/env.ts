import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(8000),
  MONGODB_URI: z.string().default("mongodb://localhost:27017/restaurant_billing?replicaSet=rs0"),
  JWT_SECRET: z.string().min(16).default("dev-only-change-this-secret"),
  JWT_EXPIRE_MINUTES: z.coerce.number().default(720),
  CORS_ORIGINS: z.string().default("http://localhost:5173,http://localhost:5174"),
  /** Needs a replica set. Set to "false" only for a standalone dev MongoDB. */
  USE_TRANSACTIONS: z.enum(["true", "false"]).default("true").transform(v => v === "true"),
});

export const env = envSchema.parse(process.env);
export const corsOrigins = env.CORS_ORIGINS.split(",").map((origin) => origin.trim());
