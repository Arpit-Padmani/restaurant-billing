import axios from "axios";

export const api = axios.create({ baseURL: "/api" });
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("billing_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// An expired or revoked token sends the user back to the login screen.
api.interceptors.response.use(r => r, (error) => {
  if (error?.response?.status === 401 && !String(error.config?.url).includes("/auth/login")) {
    localStorage.removeItem("billing_token"); localStorage.removeItem("billing_user");
    if (location.pathname !== "/login") location.assign("/login");
  }
  return Promise.reject(error);
});

export type Role = "admin" | "cashier" | "waiter" | "kitchen";
export type User = { id: string; name: string; email: string; role: Role };

export type Table = {
  id: string; name: string; capacity: number; status: "free" | "open" | "billed"; zone?: string;
  order_id?: string; order_no?: number; invoice_id?: string; invoice_no?: string; amount?: number; minutes?: number; // amount in paise
};
export type MenuItem = { id: string; name: string; category_id: string; price: number; is_veg: boolean; is_available: boolean };

export const money = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
