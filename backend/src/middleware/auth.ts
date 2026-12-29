import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { UserModel } from "../modules/users/user.model.js";
import { AppError } from "../utils/app-error.js";

export type Role = "admin" | "cashier" | "waiter" | "kitchen";
export type AuthUser = { id: string; role: Role; name: string; email: string };
export type AuthRequest = Request & { user?: AuthUser };

/** Verifies the bearer token, then re-reads the user so deactivated accounts and role changes apply at once. */
export function requireAuth(req: AuthRequest, _res: Response, next: NextFunction) {
  (async () => {
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, "") || (typeof req.query.token === "string" ? req.query.token : "");
    if (!token) throw new AppError(401, "Login required");
    const payload = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload;
    const user = await UserModel.findById(payload.sub);
    if (!user || !user.is_active) throw new AppError(401, "Account is inactive or no longer exists");
    req.user = { id: user.id, role: user.role as Role, name: user.name, email: user.email };
  })().then(() => next(), next);
}
