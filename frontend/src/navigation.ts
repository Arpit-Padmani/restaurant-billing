import type { Role } from "./api/client";

export type NavItem = { path: string; label: string; icon: string; roles: Role[]; also?: string[] };

/** Single source of truth for the sidebar AND route access. `also` lists detail routes that belong to the same item. */
export const NAV_ITEMS: NavItem[] = [
  { path: "/tables", label: "Tables", icon: "table_restaurant", roles: ["admin", "cashier", "waiter"] },
  { path: "/pos", label: "Orders (POS)", icon: "point_of_sale", roles: ["admin", "cashier", "waiter"] },
  { path: "/invoices", label: "Billing & Invoices", icon: "receipt_long", roles: ["admin", "cashier"], also: ["/billing", "/payment", "/receipt"] },
  { path: "/kitchen", label: "Kitchen", icon: "skillet", roles: ["admin", "kitchen"] },
  { path: "/customers", label: "Customers", icon: "group", roles: ["admin", "cashier"] },
  { path: "/coupons", label: "Coupons", icon: "confirmation_number", roles: ["admin"] },
  { path: "/menu", label: "Menu", icon: "menu_book", roles: ["admin"] },
  { path: "/dashboard", label: "Reports", icon: "bar_chart", roles: ["admin"] },
  { path: "/settings", label: "Settings", icon: "settings", roles: ["admin"] },
];

const within = (pathname: string, base: string) => pathname === base || pathname.startsWith(base + "/");
export const matchNav = (pathname: string) => NAV_ITEMS.find(i => [i.path, ...(i.also ?? [])].some(b => within(pathname, b)));
export const navFor = (role: Role) => NAV_ITEMS.filter(i => i.roles.includes(role));
/** Where each role lands after sign-in. */
export const homeFor = (role: Role) => (role === "kitchen" ? "/kitchen" : "/tables");

const TITLES: [string, string][] = [
  ["/settings/users", "Staff Users"], ["/coupons/new", "Create Coupon"], ["/coupons/", "Edit Coupon"], ["/billing", "Billing"], ["/payment", "Payment"],
  ["/receipt", "Receipt (80 mm Print)"], ["/invoices", "Invoice List"], ["/customers", "Customers (CRM)"], ["/coupons", "Coupon List"], ["/menu", "Menu List"],
  ["/kitchen", "Kitchen Screen (KDS)"], ["/pos", "Orders (POS)"], ["/tables", "Table View"], ["/settings", "Settings"], ["/dashboard", "Reports"],
];
export const titleFor = (pathname: string) => TITLES.find(([p]) => pathname.startsWith(p))?.[1] ?? "Overview";
