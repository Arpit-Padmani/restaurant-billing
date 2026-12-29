import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/app-error.js";
import { UserModel } from "../users/user.model.js";

export const publicUser = (u: { id?: string; name: string; email: string; role: string }) => ({ id: u.id, name: u.name, email: u.email, role: u.role });

export async function login(email: string, password: string) {
  const user = await UserModel.findOne({ email: email.trim().toLowerCase() });
  // Same message for unknown email / wrong password / inactive, so accounts can't be probed.
  const ok = user && user.is_active && (await bcrypt.compare(password, user.password_hash));
  if (!ok) throw new AppError(401, "Invalid email or password");
  const access_token = jwt.sign({ sub: user.id, role: user.role }, env.JWT_SECRET, { expiresIn: `${env.JWT_EXPIRE_MINUTES}m` });
  return { access_token, token_type: "bearer", user: publicUser(user) };
}
