import type { NextFunction, Response } from "express";
import { AppError } from "../utils/app-error.js";
import type { AuthRequest, Role } from "./auth.js";

export const requireRole = (...roles: Role[]) => (req: AuthRequest, _res: Response, next: NextFunction) => {
  if (!req.user || !roles.includes(req.user.role)) return next(new AppError(403, "You don't have permission to do this"));
  next();
};
