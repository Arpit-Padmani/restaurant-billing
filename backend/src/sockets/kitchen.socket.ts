import jwt from "jsonwebtoken";
import type { Server } from "socket.io";
import { env } from "../config/env.js";
import { UserModel } from "../modules/users/user.model.js";

/** Kitchen/floor screens connect with the same JWT as the REST API (auth: { token }). Events are pushed by the services via lib/realtime. */
export function registerKitchenSocket(io: Server) {
  io.use(async (socket, next) => {
    try {
      const token = (socket.handshake.auth?.token as string | undefined) ?? (socket.handshake.query?.token as string | undefined);
      if (!token) return next(new Error("Login required"));
      const payload = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload; const user = await UserModel.findById(payload.sub);
      if (!user?.is_active) return next(new Error("Account is inactive"));
      next();
    } catch { next(new Error("Invalid token")); }
  });
  io.on("connection", socket => { socket.join("kitchen"); });
}
