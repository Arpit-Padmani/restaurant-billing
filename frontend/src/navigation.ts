import type { Role } from "./api/client";

export type NavSection = "Setup" | "Operations" | "Billing & Guests" | "Management";
export type NavItem = { path: string; label: string; icon: string; section: NavSection; roles: Role[]; also?: string[] };

/**
 * Single source of truth for the sidebar AND route access.
 * Ordered by restaurant workflow: setup catalog -> run shift -> bill & review -> insights & settings.
 * `also` lists detail/alias routes that belong to the same item.
 */
export const NAV_ITEMS: NavItem[] = [
  // Setup: what an admin configures first before taking orders
  { path: "/menu", label: "Menu", icon: "menu_book", section: "Setup", roles: ["admin"] },
  { path: "/coupons", label: "Coupons", icon: "confirmation_number", section: "Setup", roles: ["admin"] },

  // Operations: live floor, counter/delivery orders, and kitchen
  { path: "/tables", label: "Tables", icon: "table_restaurant", section: "Operations", roles: ["admin", "cashier", "waiter"] },
  { path: "/pos", label: "Orders", icon: "shopping_bag", section: "Operations", roles: ["admin", "cashier", "waiter"] },
  { path: "/kitchen", label: "Kitchen", icon: "skillet", section: "Operations", roles: ["admin", "kitchen"] },

  // Billing & Guests: invoices, full history, and customer directory
  { path: "/invoices", label: "Billing & Invoices", icon: "receipt_long", section: "Billing & Guests", roles: ["admin", "cashier"], also: ["/billing", "/payment", "/receipt"] },
  { path: "/orders/history", label: "Order History", icon: "history", section: "Billing & Guests", roles: ["admin", "cashier", "waiter"], also: ["/order/history", "/orders"] },
  { path: "/customers", label: "Customers", icon: "group", section: "Billing & Guests", roles: ["admin", "cashier"] },

  // Management: analytics and restaurant/staff settings
  { path: "/dashboard", label: "Reports", icon: "bar_chart", section: "Management", roles: ["admin"] },
  { path: "/settings", label: "Settings", icon: "settings", section: "Management", roles: ["admin"] },
];

const within = (pathname: string, base: string) => pathname === base || pathname.startsWith(base + "/");
export const matchNav = (pathname: string) => NAV_ITEMS.find(i => [i.path, ...(i.also ?? [])].some(b => within(pathname, b)));
export const navFor = (role: Role) => NAV_ITEMS.filter(i => i.roles.includes(role));
/** Where each role lands after sign-in. */
export const homeFor = (role: Role) => (role === "kitchen" ? "/kitchen" : "/tables");

const TITLES: [string, string][] = [
  ["/settings/users", "Staff Users"], ["/coupons/new", "Create Coupon"], ["/coupons/", "Edit Coupon"], ["/billing", "Billing"], ["/payment", "Payment"],
  ["/receipt", "Receipt (80 mm Print)"], ["/invoices", "Invoice List"], ["/customers", "Customers (CRM)"], ["/coupons", "Coupon List"], ["/menu", "Menu List"],
  ["/kitchen", "Kitchen Screen (KDS)"], ["/orders/history", "Order History"], ["/pos", "Orders"], ["/tables", "Table View"], ["/settings", "Settings"], ["/dashboard", "Reports"],
];
export const titleFor = (pathname: string) => TITLES.find(([p]) => pathname.startsWith(p))?.[1] ?? "Overview";
