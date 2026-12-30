import axios, { type InternalAxiosRequestConfig } from "axios";
import { trackApiStart } from "./loading";

const rawApiOrigin = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, "");
const apiBaseUrl = rawApiOrigin ? (rawApiOrigin.endsWith("/api") ? rawApiOrigin : `${rawApiOrigin}/api`) : "/api";

type TrackedConfig = InternalAxiosRequestConfig & { _endLoad?: () => void };

/** Pass in axios config for background polls so they don't flash the global loader. */
export const SILENT_HEADER = "X-Silent-Loader";

export const api = axios.create({ baseURL: apiBaseUrl });
api.interceptors.request.use((config: TrackedConfig) => {
  const token = localStorage.getItem("billing_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  const silent = Boolean(config.headers.get?.(SILENT_HEADER) ?? config.headers[SILENT_HEADER]);
  if (silent) {
    if (typeof config.headers.delete === "function") config.headers.delete(SILENT_HEADER);
    else delete config.headers[SILENT_HEADER];
  } else {
    config._endLoad = trackApiStart(config.method ?? "GET");
  }
  return config;
});

// Track response completion and send expired tokens back to login.
api.interceptors.response.use(
  (r) => {
    (r.config as TrackedConfig)._endLoad?.();
    return r;
  },
  (error) => {
    (error?.config as TrackedConfig | undefined)?._endLoad?.();
    if (error?.response?.status === 401 && !String(error.config?.url).includes("/auth/login")) {
      localStorage.removeItem("billing_token"); localStorage.removeItem("billing_user");
      if (location.pathname !== "/login") location.assign("/login");
    }
    return Promise.reject(error);
  },
);

export type Role = "admin" | "cashier" | "waiter" | "kitchen";
export type User = { id: string; name: string; email: string; role: Role };

export type Table = {
  id: string; name: string; capacity: number; status: "free" | "open" | "billed"; zone?: string;
  order_id?: string; order_no?: number; invoice_id?: string; invoice_no?: string; amount?: number; minutes?: number; // amount in paise
};
export type MenuItem = { id: string; name: string; category_id: string; price: number; is_veg: boolean; is_available: boolean };

export const money = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
