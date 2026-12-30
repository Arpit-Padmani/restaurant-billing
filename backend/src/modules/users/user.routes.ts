import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/role.js";
import { route } from "../../lib/http.js";
import { found, oid } from "../../lib/ids.js";
import { AppError } from "../../utils/app-error.js";
import { InvoiceModel } from "../invoices/invoice.model.js";
import { OrderModel } from "../orders/order.model.js";
import { UserModel } from "./user.model.js";

const base = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().toLowerCase().email(),
  role: z.enum(["admin", "cashier", "waiter", "kitchen"]),
  is_active: z.boolean().default(true),
});
const createSchema = base.extend({ password: z.string().min(8, "At least 8 characters").max(128) });
const patchSchema = base.partial().extend({ password: z.string().min(8, "At least 8 characters").max(128).optional() });

/** The restaurant can never end up with no active admin. */
async function assertAdminRemains(userId: string, becomesNonAdminOrInactive: boolean) {
  if (!becomesNonAdminOrInactive) return;
  const others = await UserModel.countDocuments({ role: "admin", is_active: true, _id: { $ne: oid(userId) } });
  if (others === 0) throw new AppError(400, "At least one active admin is required.");
}

export const userRoutes = Router();
userRoutes.use(requireAuth, requireRole("admin"));
userRoutes.get("/", route(async (_req, res) => res.json(await UserModel.find().sort({ name: 1 }))));
userRoutes.post("/", route(async (req, res) => {
  const b = createSchema.parse(req.body);
  const { password, ...rest } = b;
  res.status(201).json(await UserModel.create({ ...rest, password_hash: await bcrypt.hash(password, 10) }));
}));
userRoutes.patch("/:id", route(async (req, res) => {
  const b = patchSchema.parse(req.body); const user = found(await UserModel.findById(oid(String(req.params.id))), "User");
  const isSelf = user.id === req.user!.id;
  if (isSelf && b.is_active === false) throw new AppError(400, "You can't deactivate your own account.");
  if (isSelf && b.role && b.role !== "admin") throw new AppError(400, "You can't remove your own admin role.");
  const demoted = user.role === "admin" && user.is_active && ((b.role && b.role !== "admin") || b.is_active === false);
  await assertAdminRemains(user.id, !!demoted);
  const { password, ...rest } = b;
  Object.assign(user, rest); if (password) user.password_hash = await bcrypt.hash(password, 10);
  res.json(await user.save());
}));
userRoutes.delete("/:id", route(async (req, res) => {
  const user = found(await UserModel.findById(oid(String(req.params.id))), "User");
  if (user.id === req.user!.id) throw new AppError(400, "You can't delete your own account.");
  await assertAdminRemains(user.id, user.role === "admin" && user.is_active);
  const used = (await OrderModel.exists({ is_deleted: { $ne: true }, created_by: user._id })) || (await InvoiceModel.exists({ is_deleted: { $ne: true }, $or: [{ created_by: user._id }, { "payments.received_by": user._id }] }));
  if (used) throw new AppError(409, "This user has orders or bills on record. Set them inactive instead.");
  await user.deleteOne(); res.status(204).end();
}));
