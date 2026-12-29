import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/role.js";
import { route } from "../../lib/http.js";
import { invoiceRequestSchema, paymentsSchema, voidSchema } from "./invoice.schema.js";
import { addPayments, createInvoice, getInvoice, listInvoices, previewInvoice, voidInvoice } from "./invoice.service.js";

export const invoiceRoutes = Router();
invoiceRoutes.use(requireAuth, requireRole("admin", "cashier"));
invoiceRoutes.get("/", route(async (req, res) => res.json(await listInvoices(z.object({ q: z.string().optional(), status: z.enum(["paid", "unpaid", "partial", "void"]).optional(), date: z.string().optional(), from: z.string().optional(), to: z.string().optional() }).parse(req.query)))));
invoiceRoutes.post("/preview", route(async (req, res) => res.json(await previewInvoice(invoiceRequestSchema.parse(req.body)))));
invoiceRoutes.post("/", route(async (req, res) => res.status(201).json(await createInvoice(invoiceRequestSchema.parse(req.body), req.user!))));
invoiceRoutes.get("/:id", route(async (req, res) => res.json(await getInvoice(String(req.params.id)))));
invoiceRoutes.post("/:id/payments", route(async (req, res) => res.json(await addPayments(String(req.params.id), paymentsSchema.parse(req.body).payments, req.user!))));
invoiceRoutes.post("/:id/void", requireRole("admin"), route(async (req, res) => res.json(await voidInvoice(String(req.params.id), voidSchema.parse(req.body).reason, req.user!))));
