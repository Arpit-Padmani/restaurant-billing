import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../utils/app-error.js";

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof AppError) return res.status(error.statusCode).json({ error: error.message });
  if (error instanceof ZodError) return res.status(422).json({ error: error.issues[0] ? `${error.issues[0].path.join(".") || "input"}: ${error.issues[0].message}` : "Invalid input", details: error.issues });
  if (error?.code === 11000) return res.status(409).json({ error: `Already exists: ${Object.keys(error.keyPattern ?? {}).join(", ") || "duplicate value"}` });
  if (error?.name === "CastError") return res.status(400).json({ error: "Invalid id" });
  if (error?.name === "JsonWebTokenError" || error?.name === "TokenExpiredError") return res.status(401).json({ error: "Invalid or expired token" });
  if (error?.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON body" });
  console.error(error);
  res.status(500).json({ error: "Something went wrong on the server" });
};
