import express from "express";
import cors from "cors";
import { corsOrigins } from "./config/env.js";
import { connectDatabase } from "./config/db.js";
import { errorHandler } from "./middleware/error.js";
import { authRoutes } from "./modules/auth/auth.routes.js";
import { couponRoutes } from "./modules/coupons/coupon.routes.js";
import { customerRoutes } from "./modules/customers/customer.routes.js";
import { invoiceRoutes } from "./modules/invoices/invoice.routes.js";
import { kitchenRoutes } from "./modules/kitchen/kitchen.routes.js";
import { categoryRoutes, menuRoutes } from "./modules/menu/menu.routes.js";
import { orderItemRoutes, orderRoutes } from "./modules/orders/order.routes.js";
import { reportRoutes } from "./modules/reports/report.routes.js";
import { settingRoutes } from "./modules/settings/setting.routes.js";
import { tableRoutes } from "./modules/tables/table.routes.js";
import { userRoutes } from "./modules/users/user.routes.js";
import { AppError } from "./utils/app-error.js";

export const app = express();
app.use(cors({ origin: corsOrigins }));
app.use(express.json({ limit: "100kb" }));
app.get("/health", (_req, res) => res.json({ status: "ok", service: "restaurant-billing-api" }));
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/menu-items", menuRoutes);
app.use("/api/tables", tableRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/order-items", orderItemRoutes);
app.use("/api/kitchen", kitchenRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/coupons", couponRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/settings", settingRoutes);
app.use("/api", (_req, _res, next) => next(new AppError(404, "Route not found")));
app.use(errorHandler);

export default async function handler(req: express.Request, res: express.Response) {
  if (req.method !== "OPTIONS") await connectDatabase();
  return app(req, res);
}
