import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/role.js";
import { route } from "../../lib/http.js";
import { found, oid } from "../../lib/ids.js";
import { AppError } from "../../utils/app-error.js";
import { CategoryModel, MenuItemModel } from "./menu.model.js";

const catSchema = z.object({ name: z.string().trim().min(1).max(40), sort_order: z.number().int().default(0) });
const itemSchema = z.object({
  category_id: z.string().min(1), name: z.string().trim().min(1).max(80), description: z.string().trim().max(200).default(""),
  price: z.number().int().positive("Price must be above 0"), is_veg: z.boolean().default(true), is_available: z.boolean().default(true),
});

export const categoryRoutes = Router();
categoryRoutes.use(requireAuth);
categoryRoutes.get("/", route(async (_req, res) => res.json(await CategoryModel.find().sort({ sort_order: 1, name: 1 }))));
categoryRoutes.post("/", requireRole("admin"), route(async (req, res) => res.status(201).json(await CategoryModel.create(catSchema.parse(req.body)))));
categoryRoutes.patch("/:id", requireRole("admin"), route(async (req, res) => {
  const c = found(await CategoryModel.findById(oid(String(req.params.id))), "Category"); Object.assign(c, catSchema.partial().parse(req.body)); res.json(await c.save());
}));
categoryRoutes.delete("/:id", requireRole("admin"), route(async (req, res) => {
  const c = found(await CategoryModel.findById(oid(String(req.params.id))), "Category");
  if (await MenuItemModel.exists({ category_id: c._id })) throw new AppError(409, `Move or delete the dishes in "${c.name}" first.`);
  await c.deleteOne(); res.status(204).end();
}));

export const menuRoutes = Router();
menuRoutes.use(requireAuth);
menuRoutes.get("/", route(async (req, res) => {
  const q = z.object({ category_id: z.string().optional(), q: z.string().optional(), available: z.enum(["true", "false"]).optional() }).parse(req.query);
  const filter: Record<string, unknown> = {};
  if (q.category_id) filter.category_id = oid(q.category_id, "Category");
  if (q.available) filter.is_available = q.available === "true";
  if (q.q) filter.name = { $regex: q.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  res.json(await MenuItemModel.find(filter).sort({ name: 1 }));
}));
menuRoutes.post("/", requireRole("admin"), route(async (req, res) => {
  const b = itemSchema.parse(req.body); found(await CategoryModel.findById(oid(b.category_id, "Category")), "Category");
  res.status(201).json(await MenuItemModel.create(b));
}));
menuRoutes.patch("/:id", requireRole("admin"), route(async (req, res) => {
  const b = itemSchema.partial().parse(req.body); const m = found(await MenuItemModel.findById(oid(String(req.params.id))), "Menu item");
  if (b.category_id) found(await CategoryModel.findById(oid(b.category_id, "Category")), "Category");
  Object.assign(m, b); res.json(await m.save());
}));
menuRoutes.delete("/:id", requireRole("admin"), route(async (req, res) => { found(await MenuItemModel.findByIdAndDelete(oid(String(req.params.id))), "Menu item"); res.status(204).end(); }));
