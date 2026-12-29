import type { NextFunction, Request, Response } from "express";
import type { AuthRequest } from "../middleware/auth.js";

/** Wraps an async handler so thrown errors reach the error middleware (Express 4 doesn't). */
export const route = (fn: (req: AuthRequest, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => { fn(req as AuthRequest, res).catch(next); };
