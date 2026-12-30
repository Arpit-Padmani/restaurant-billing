import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { isAxiosError } from "axios";
import { io } from "socket.io-client";
import { api, SILENT_HEADER, type Table } from "../api/client";
import { apiType, mapCategory, mapCoupon, mapCustomer, mapInvoice, mapMenuItem, mapOrder, mapSettings, mapStaff, mapTable } from "../api/mappers";
import { useAuth } from "../context/AuthContext";
import type { AppState, Category, Coupon, Customer, DeliveryPlatform, Invoice, KitchenStatus, MenuItem, Order, OrderLine, OrderType, Payment, Settings, StaffUser, TableRec } from "./types";

/**
 * App data, served by the REST API. Screens read `state` (camelCase) and call `actions` (async, each returns a Result).
 * Unsent cart lines ("drafts") live only in the browser until "Send to kitchen" posts them.
 */
export type Result<T = void> = { ok: true; value: T } | { ok: false; error: string };
const ok = <T,>(value: T): Result<T> => ({ ok: true, value });
const fail = (error: string): Result<never> => ({ ok: false, error });
export const errorText = (e: unknown) => isAxiosError(e) ? (e.response?.data?.error ?? (e.response ? `Request failed (${e.response.status})` : "Can't reach the server. Is the backend running?")) : e instanceof Error ? e.message : "Something went wrong";
async function call<T>(fn: () => Promise<T>): Promise<Result<T>> { try { return ok(await fn()); } catch (e) { return fail(errorText(e)); } }

export const activeOrderStatuses = ["open", "billed"] as const;
const countable = (l: OrderLine) => l.status !== "cancelled" && l.status !== "draft";
let draftSeq = 0;

const EMPTY: AppState = { categories: [], menu: [], tables: [], customers: [], coupons: [], orders: [], invoices: [], staff: [], settings: { name: "", address: "", phone: "", gstin: "", taxRate: 5, invoicePrefix: "INV", upiId: "", branch: "" }, };
type Key = "categories" | "menu" | "tables" | "customers" | "coupons" | "orders" | "invoices" | "staff" | "settings";
const ALL: Key[] = ["categories", "menu", "tables", "customers", "coupons", "orders", "invoices", "staff", "settings"];
/** Roles that can't read a list simply get an empty one (the API answers 403). */
const list = async <T,>(path: string, map: (r: any) => T, params?: object, silent?: boolean): Promise<T[]> => { try { return (await api.get(path, { params, ...(silent && { headers: { [SILENT_HEADER]: "1" } }) })).data.map(map); } catch { return []; } };
const loaders: Record<Key, (silent?: boolean) => Promise<unknown>> = {
  categories: s => list("/categories", mapCategory, undefined, s), menu: s => list("/menu-items", mapMenuItem, undefined, s), tables: s => list("/tables", mapTable, undefined, s), customers: s => list("/customers", mapCustomer, undefined, s),
  coupons: s => list("/coupons", mapCoupon, undefined, s), orders: s => list("/orders", mapOrder, undefined, s), invoices: s => list("/invoices", mapInvoice, undefined, s), staff: s => list("/users", mapStaff, undefined, s),
  settings: async s => { try { return mapSettings((await api.get("/settings", s ? { headers: { [SILENT_HEADER]: "1" } } : undefined)).data); } catch { return EMPTY.settings; } },
};

type Draft = Record<string, OrderLine[]>;
type Ctx = { state: AppState; actions: ReturnType<typeof createActions>; tableViews: Table[]; loading: boolean; error: string; reload: (keys?: Key[], silent?: boolean) => Promise<void> };
const AppDataContext = createContext<Ctx | undefined>(undefined);

function createActions(get: () => { state: AppState; drafts: Draft }, setDrafts: (fn: (d: Draft) => Draft) => void, reload: (keys: Key[], silent?: boolean) => Promise<void>) {
  const orderOf = (id: string) => get().state.orders.find(o => o.id === id);
  const O: Key[] = ["orders", "tables"];
  /** Run an API call, then refresh what it touched. */
  async function run<T>(fn: () => Promise<T>, keys: Key[]): Promise<Result<T>> { const r = await call(fn); await reload(keys); return r; }
  const flat = <T,>(r: Result<unknown>, v: T): Result<T> => (r.ok ? ok(v) : r);

  return {
    // ---- orders ----
    async createOrder(p: { type: OrderType; tableId?: string | null; deliveryPlatform?: DeliveryPlatform; platformOrderId?: string; customerName?: string; phone?: string; address?: string; items: { itemId: string; qty: number; note: string }[] }): Promise<Result<string>> {
      if (!p.items.length) return fail("Add at least 1 menu item to create an order.");
      const r = await run(async () => (await api.post("/orders", {
        type: apiType(p.type),
        table_id: p.type === "dine-in" ? p.tableId ?? null : null,
        delivery_platform: p.type === "delivery" ? p.deliveryPlatform ?? "direct" : "direct",
        platform_order_id: p.type === "delivery" ? p.platformOrderId ?? "" : "",
        customer_name: p.customerName ?? "",
        phone: p.phone ?? "",
        address: p.address ?? "",
        items: p.items.map(l => ({ menu_item_id: l.itemId, qty: l.qty, note: l.note })),
      })).data.id as string, O); return r;
    },
    async updateOrder(id: string, patch: Partial<Pick<Order, "type" | "tableId" | "deliveryPlatform" | "platformOrderId" | "customerName" | "phone" | "address" | "customerId">>, opts?: { silent?: boolean }): Promise<Result> {
      const body: Record<string, unknown> = {};
      if (patch.type) body.type = apiType(patch.type); if (patch.tableId !== undefined) body.table_id = patch.tableId; if (patch.customerId !== undefined) body.customer_id = patch.customerId;
      if (patch.deliveryPlatform !== undefined) body.delivery_platform = patch.deliveryPlatform; if (patch.platformOrderId !== undefined) body.platform_order_id = patch.platformOrderId;
      if (patch.customerName !== undefined) body.customer_name = patch.customerName; if (patch.phone !== undefined) body.phone = patch.phone; if (patch.address !== undefined) body.address = patch.address;
      const cfg = opts?.silent ? { headers: { [SILENT_HEADER]: "1" } } : undefined;
      const r = await call(() => api.patch(`/orders/${id}`, body, cfg));
      await reload(O, opts?.silent);
      return flat(r, undefined);
    },
    /** Adds a draft line (or bumps an untouched draft of the same dish). Local until sent. */
    addLine(orderId: string, itemId: string) {
      const it = get().state.menu.find(m => m.id === itemId); if (!it || !it.available) return;
      setDrafts(d => {
        const cur = d[orderId] ?? []; const same = cur.find(l => l.itemId === itemId && !l.note);
        return { ...d, [orderId]: same ? cur.map(l => (l === same ? { ...l, qty: l.qty + 1 } : l)) : [...cur, { id: `draft-${++draftSeq}`, itemId, name: it.name, unitPrice: it.price, qty: 1, note: "", veg: it.veg, status: "draft" }] };
      });
    },
    /** Spec 5.1: draft/pending lines can shrink; once the kitchen starts, only an Admin cancels. */
    async changeQty(orderId: string, lineId: string, delta: number): Promise<Result> {
      const l = orderOf(orderId)?.lines.find(x => x.id === lineId); if (!l) return fail("Item not found.");
      if (l.status === "draft") { setDrafts(d => ({ ...d, [orderId]: (d[orderId] ?? []).flatMap(x => (x.id !== lineId ? [x] : x.qty + delta <= 0 ? [] : [{ ...x, qty: x.qty + delta }])) })); return ok(undefined); }
      if (delta < 0 && l.status !== "pending") return fail("The kitchen has started this item. Ask an Admin to cancel it.");
      const q = l.qty + delta;
      return flat(await run(() => (q <= 0 ? api.patch(`/order-items/${lineId}`, { cancel: true }) : api.patch(`/order-items/${lineId}`, { qty: q })), O), undefined);
    },
    setNote(orderId: string, lineId: string, note: string) { setDrafts(d => ({ ...d, [orderId]: (d[orderId] ?? []).map(l => (l.id === lineId ? { ...l, note } : l)) })); },
    /** Posts the drafts; the kitchen sees them at once. Returns how many lines were sent. */
    async sendToKitchen(orderId: string): Promise<Result<number>> {
      const drafts = get().drafts[orderId] ?? [];
      if (!drafts.length) return ok(0);
      // Remove drafts immediately before the POST so a concurrent reload/socket update never renders items twice.
      setDrafts(d => { const { [orderId]: _gone, ...rest } = d; return rest; });
      const r = await call(() => api.post(`/orders/${orderId}/items`, { items: drafts.map(l => ({ menu_item_id: l.itemId, qty: l.qty, note: l.note })) }));
      if (!r.ok) {
        // Restore unsent drafts if the request failed so nothing is lost.
        setDrafts(d => ({ ...d, [orderId]: [...drafts, ...(d[orderId] ?? [])] }));
        return r;
      }
      await reload(O);
      return ok(drafts.length);
    },
    /** Kitchen: move every line in `from` one step to `to`. */
    async setLineStatuses(orderId: string, from: KitchenStatus, to: KitchenStatus): Promise<Result> {
      const lines = (orderOf(orderId)?.lines ?? []).filter(l => l.status === from);
      return flat(await run(async () => { for (const l of lines) await api.patch(`/order-items/${l.id}`, { kitchen_status: to }); }, O), undefined);
    },
    async cancelLine(orderId: string, lineId: string, reason: string): Promise<Result> {
      const l = orderOf(orderId)?.lines.find(x => x.id === lineId);
      if (l?.status === "draft") { setDrafts(d => ({ ...d, [orderId]: (d[orderId] ?? []).filter(x => x.id !== lineId) })); return ok(undefined); }
      return flat(await run(() => api.patch(`/order-items/${lineId}`, { cancel: true, cancel_reason: reason }), O), undefined);
    },
    async cancelOrder(orderId: string, reason?: string): Promise<Result> {
      const r = await run(() => api.post(`/orders/${orderId}/cancel`, reason?.trim() ? { reason: reason.trim() } : {}), O);
      if (r.ok) setDrafts(d => { const { [orderId]: _gone, ...rest } = d; return rest; });
      return flat(r, undefined);
    },
    async transferOrder(fromTableId: string, toTableId: string): Promise<Result> {
      const o = get().state.orders.find(x => x.tableId === fromTableId && activeOrderStatuses.includes(x.status as "open")); if (!o) return fail("That table has no open order.");
      return flat(await run(() => api.post(`/orders/${o.id}/transfer`, { table_id: toTableId }), O), undefined);
    },

    // ---- invoices ----
    async createInvoice(orderId: string, opts: { couponCode?: string; manualDiscount: number; customerId?: string | null }): Promise<Result<string>> {
      const existing = get().state.invoices.find(i => i.orderId === orderId && i.status !== "void"); if (existing) return ok(existing.id);
      if ((get().drafts[orderId] ?? []).length) return fail("Send the new items to the kitchen before billing.");
      return run(async () => (await api.post("/invoices", { order_id: orderId, customer_id: opts.customerId ?? null, coupon_code: opts.couponCode || undefined, manual_discount: opts.manualDiscount })).data.id as string, ["orders", "tables", "invoices", "coupons"]);
    },
    async voidInvoice(id: string, reason: string): Promise<Result> { return flat(await run(() => api.post(`/invoices/${id}/void`, { reason }), ["orders", "tables", "invoices", "coupons"]), undefined); },
    async addPayments(id: string, entries: { mode: Payment["mode"]; amount: number; reference: string }[]): Promise<Result<{ paid: boolean; balance: number }>> {
      const r = await run(async () => (await api.post(`/invoices/${id}/payments`, { payments: entries.filter(e => e.amount > 0) })).data, ["orders", "tables", "invoices", "customers"]);
      if (!r.ok) return r; const paid = r.value.payments.reduce((t: number, p: Payment) => t + p.amount, 0); return ok({ paid: r.value.status === "paid", balance: r.value.grand_total - paid });
    },

    // ---- customers / coupons ----
    async saveCustomer(c: Pick<Customer, "name" | "phone"> & Partial<Customer>, id?: string): Promise<Result<string>> {
      const body = { name: c.name, phone: c.phone, email: c.email ?? "", notes: c.notes ?? "" };
      return run(async () => (id ? (await api.patch(`/customers/${id}`, body)).data.id : (await api.post("/customers", body)).data.id) as string, ["customers"]);
    },
    async saveCoupon(c: Omit<Coupon, "id" | "used">, id?: string): Promise<Result<string>> {
      const body = { code: c.code, type: c.type, value: c.value, max_discount: c.maxDiscount ?? null, min_order_amount: c.minOrder, valid_from: c.validFrom, valid_to: c.validTo, usage_limit: c.usageLimit, is_active: c.active };
      return run(async () => (id ? (await api.patch(`/coupons/${id}`, body)).data.id : (await api.post("/coupons", body)).data.id) as string, ["coupons"]);
    },
    async deleteCoupon(id: string): Promise<Result> { return flat(await run(() => api.delete(`/coupons/${id}`), ["coupons"]), undefined); },
    async deleteCustomer(id: string): Promise<Result> { return flat(await run(() => api.delete(`/customers/${id}`), ["customers"]), undefined); },

    // ---- menu / tables / staff / settings ----
    async saveMenuItem(m: Omit<MenuItem, "id">, id?: string): Promise<Result> {
      const body = { category_id: m.categoryId, name: m.name, description: m.desc, price: m.price, is_veg: m.veg, is_available: m.available };
      return flat(await run(() => (id ? api.patch(`/menu-items/${id}`, body) : api.post("/menu-items", body)), ["menu"]), undefined);
    },
    async deleteMenuItem(id: string): Promise<Result> { return flat(await run(() => api.delete(`/menu-items/${id}`), ["menu"]), undefined); },
    /** The modal edits the whole list; this works out what to add, rename and remove. New rows have ids starting "c_". */
    async saveCategories(next: Category[]): Promise<Result> {
      const prev = get().state.categories; const names = next.map(c => c.name.trim().toLowerCase());
      if (names.some(n => !n)) return fail("Category names can't be empty."); if (new Set(names).size !== names.length) return fail("Category names must be unique.");
      return flat(await run(async () => {
        for (const c of prev.filter(p => !next.some(n => n.id === p.id))) await api.delete(`/categories/${c.id}`);
        for (const [i, c] of next.entries()) {
          const old = prev.find(p => p.id === c.id);
          if (!old) await api.post("/categories", { name: c.name.trim(), sort_order: i }); else await api.patch(`/categories/${c.id}`, { name: c.name.trim(), sort_order: i });
        }
      }, ["categories", "menu"]), undefined);
    },
    async saveTable(t: Omit<TableRec, "id">, id?: string): Promise<Result> { return flat(await run(() => (id ? api.patch(`/tables/${id}`, t) : api.post("/tables", t)), ["tables"]), undefined); },
    async deleteTable(id: string): Promise<Result> { return flat(await run(() => api.delete(`/tables/${id}`), ["tables"]), undefined); },
    async saveStaff(u: Omit<StaffUser, "id"> & { password?: string }, id?: string): Promise<Result> {
      const body = { name: u.name, email: u.email, role: u.role, is_active: u.active, ...(u.password ? { password: u.password } : {}) };
      return flat(await run(() => (id ? api.patch(`/users/${id}`, body) : api.post("/users", body)), ["staff"]), undefined);
    },
    async deleteStaff(id: string): Promise<Result> { return flat(await run(() => api.delete(`/users/${id}`), ["staff"]), undefined); },
    async saveSettings(p: Settings): Promise<Result> {
      return flat(await run(() => api.put("/settings", { restaurant_name: p.name, branch: p.branch, address: p.address, phone: p.phone, gstin: p.gstin, tax_rate: p.taxRate, invoice_prefix: p.invoicePrefix, upi_id: p.upiId }), ["settings"]), undefined);
    },
  };
}

export function AppDataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [server, setServer] = useState<AppState>(EMPTY); const [drafts, setDrafts] = useState<Draft>({}); const [tableViews, setTableViews] = useState<Table[]>([]);
  const [loading, setLoading] = useState(false); const [error, setError] = useState("");

  // Unsent lines are shown inside their order, so every screen sees one cart.
  const state = useMemo<AppState>(() => ({ ...server, orders: server.orders.map(o => (drafts[o.id]?.length ? { ...o, lines: [...o.lines, ...drafts[o.id]] } : o)) }), [server, drafts]);
  const ref = useRef({ state, drafts }); ref.current = { state, drafts };

  const reload = useCallback(async (keys: Key[] = ALL, silent = false) => {
    const results = await Promise.all(keys.map(k => loaders[k](silent).then(v => [k, v] as const)));
    setServer(s => { const n = { ...s } as Record<string, unknown>; for (const [k, v] of results) n[k] = v; return n as unknown as AppState; });
    if (keys.includes("tables")) { try { setTableViews((await api.get("/tables", silent ? { headers: { [SILENT_HEADER]: "1" } } : undefined)).data); } catch { setTableViews([]); } }
  }, []);

  useEffect(() => {
    if (!user) { setServer(EMPTY); setDrafts({}); setTableViews([]); return; }
    setLoading(true); setError("");
    reload().catch(e => setError(errorText(e))).finally(() => setLoading(false));
    // Live updates: use Socket.IO locally; on serverless hosts (e.g. Vercel) fall back to silent polling.
    if (import.meta.env.VITE_DISABLE_SOCKET === "true") {
      const iv = setInterval(() => void reload(["orders", "tables", "invoices"], true), 15000);
      return () => clearInterval(iv);
    }
    const socketOrigin = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/api\/?$/, "").replace(/\/+$/, "") || undefined;
    const socket = io(socketOrigin, { auth: { token: localStorage.getItem("billing_token") }, transports: ["websocket", "polling"] });
    let t: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => { clearTimeout(t); t = setTimeout(() => void reload(["orders", "tables", "invoices"], true), 300); };
    socket.on("kitchen:updated", refresh); socket.on("tables:updated", refresh);
    return () => { clearTimeout(t); socket.close(); };
  }, [user?.id, reload]);

  const actions = useMemo(() => createActions(() => ref.current, setDrafts, reload), [reload]);
  const value = useMemo(() => ({ state, actions, tableViews, loading, error, reload }), [state, actions, tableViews, loading, error, reload]);
  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData() {
  const v = useContext(AppDataContext); if (!v) throw new Error("useAppData must be used inside AppDataProvider"); return v;
}

// ---- derived views ----
export const orderSubtotal = (o: Order) => o.lines.filter(countable).reduce((t, l) => t + l.qty * l.unitPrice, 0);
export const activeOrderForTable = (orders: Order[], tableId: string) =>
  orders.find(o => o.tableId === tableId && (o.status === "billed" || (o.status === "open" && o.lines.some(l => l.status !== "cancelled"))));
export const invoiceForOrder = (invoices: Invoice[], orderId: string) => invoices.find(i => i.orderId === orderId && i.status !== "void");
/** Tables with live status (free / open / billed) exactly as the server derives it. */
export const useTableViews = (): Table[] => useAppData().tableViews;
