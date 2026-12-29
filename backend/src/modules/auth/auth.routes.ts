import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { route } from "../../lib/http.js";
import { login } from "./auth.service.js";

export const authRoutes = Router();
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
authRoutes.post("/login", route(async (req, res) => { const b = loginSchema.parse(req.body); res.json(await login(b.email, b.password)); }));
authRoutes.get("/me", requireAuth, route(async (req, res) => res.json(req.user)));
