import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/role.js";
import { route } from "../../lib/http.js";
import { getSettings, saveSettings, settingsSchema } from "./setting.service.js";

export const settingRoutes = Router();
settingRoutes.use(requireAuth);
settingRoutes.get("/", route(async (_req, res) => res.json(await getSettings())));
settingRoutes.put("/", requireRole("admin"), route(async (req, res) => res.json(await saveSettings(settingsSchema.parse(req.body)))));
