import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/role.js";
import { route } from "../../lib/http.js";
import { found, oid } from "../../lib/ids.js";
import { OrderModel } from "./order.model.js";
import { addItems, addItemsSchema, cancelOrder, createOrder, createOrderSchema, patchItemSchema, setOrderCustomer, transferOrder, updateItem } from "./order.service.js";

const floor = requireRole("admin", "cashier", "waiter");
export const orderRoutes = Router();
orderRoutes.use(requireAuth);
orderRoutes.get("/", route(async (req, res) => {
  const q = z.object({ status: z.enum(["open", "billed", "paid", "cancelled"]).optional(), table_id: z.string().optional() }).parse(req.query);
  res.json(await OrderModel.find({ ...(q.status && { status: q.status }), ...(q.table_id && { table_id: oid(q.table_id, "Table") }) }).sort({ created_at: -1 }).limit(200));
}));
orderRoutes.get("/:id", route(async (req, res) => res.json(found(await OrderModel.findById(oid(String(req.params.id), "Order")), "Order"))));
orderRoutes.post("/", floor, route(async (req, res) => res.status(201).json(await createOrder(createOrderSchema.parse(req.body), req.user!))));
orderRoutes.patch("/:id", floor, route(async (req, res) => res.json(await setOrderCustomer(String(req.params.id), z.object({ type: z.enum(["dine_in", "takeaway", "delivery"]).optional(), table_id: z.string().nullable().optional(), customer_id: z.string().nullable().optional(), customer_name: z.string().trim().max(80).optional(), phone: z.string().trim().max(20).optional(), address: z.string().trim().max(200).optional() }).parse(req.body)))));
orderRoutes.post("/:id/items", floor, route(async (req, res) => res.status(201).json(await addItems(String(req.params.id), addItemsSchema.parse(req.body)))));
orderRoutes.post("/:id/transfer", floor, route(async (req, res) => res.json(await transferOrder(String(req.params.id), z.object({ table_id: z.string().min(1) }).parse(req.body).table_id))));
orderRoutes.post("/:id/cancel", floor, route(async (req, res) => res.json(await cancelOrder(String(req.params.id), z.object({ reason: z.string().trim().max(200).optional() }).parse(req.body).reason, req.user!))));

export const orderItemRoutes = Router();
orderItemRoutes.use(requireAuth);
orderItemRoutes.patch("/:id", route(async (req, res) => res.json(await updateItem(String(req.params.id), patchItemSchema.parse(req.body), req.user!))));
