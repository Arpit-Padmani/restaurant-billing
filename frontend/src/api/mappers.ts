import type { Category, Coupon, Customer, Invoice, MenuItem, Order, OrderLine, OrderType, Settings, StaffUser, TableRec } from "../data/types";

/* The API speaks snake_case (project guide §6–7); the screens use camelCase. These are the only two places that know both. */
type Raw = Record<string, any>;

export const apiType = (t: OrderType) => t.replace("-", "_");
const uiType = (t: string) => t.replace("_", "-") as OrderType;

export const mapCategory = (c: Raw): Category => ({ id: c.id, name: c.name });
export const mapMenuItem = (m: Raw): MenuItem => ({ id: m.id, categoryId: String(m.category_id), name: m.name, desc: m.description ?? "", price: m.price, veg: m.is_veg, available: m.is_available });
export const mapTable = (t: Raw): TableRec => ({ id: t.id, name: t.name, capacity: t.capacity, zone: t.zone ?? "" });
export const mapCustomer = (c: Raw): Customer => ({ id: c.id, name: c.name, phone: c.phone, email: c.email ?? "", notes: c.notes ?? "", visits: c.visits ?? 0, spend: c.total_spend ?? 0, lastVisit: c.last_visit ?? undefined });
export const mapCoupon = (c: Raw): Coupon => ({ id: c.id, code: c.code, type: c.type, value: c.value, maxDiscount: c.max_discount ?? null, minOrder: c.min_order_amount ?? 0, validFrom: c.valid_from, validTo: c.valid_to, usageLimit: c.usage_limit, used: c.used_count ?? 0, active: c.is_active });
export const mapStaff = (u: Raw): StaffUser => ({ id: u.id, name: u.name, email: u.email, role: u.role, active: u.is_active });
export const mapSettings = (s: Raw): Settings => ({ name: s.restaurant_name, address: s.address ?? "", phone: s.phone ?? "", gstin: s.gstin ?? "", taxRate: s.tax_rate, invoicePrefix: s.invoice_prefix, upiId: s.upi_id ?? "", branch: s.branch ?? "" });

const mapLine = (i: Raw): OrderLine => ({ id: i.id, itemId: String(i.menu_item_id), name: i.item_name, unitPrice: i.unit_price, qty: i.qty, note: i.note ?? "", veg: i.is_veg ?? true, status: i.kitchen_status, cancelReason: i.cancel_reason, sentAt: i.sent_at });
export const mapOrder = (o: Raw): Order => ({
  id: o.id, no: o.order_no, type: uiType(o.type), deliveryPlatform: o.delivery_platform ?? "direct", platformOrderId: o.platform_order_id ?? "", tableId: o.table_id ? String(o.table_id) : null, status: o.status, cancelReason: o.cancel_reason ?? undefined, customerName: o.customer_name ?? "", phone: o.phone ?? "", address: o.address ?? "",
  customerId: o.customer_id ? String(o.customer_id) : null, waiter: o.created_by_name ?? "", createdAt: o.created_at, lines: (o.items ?? []).map(mapLine),
});
export const mapInvoice = (i: Raw): Invoice => ({
  id: i.id, no: i.invoice_no, orderId: i.order_id ? String(i.order_id) : null, orderNo: i.order_no, customerId: i.customer_id ? String(i.customer_id) : null, customerName: i.customer_name ?? "", phone: i.phone ?? "",
  couponCode: i.coupon_code ?? null, lines: (i.lines ?? []).map((l: Raw) => ({ name: l.item_name, qty: l.qty, unitPrice: l.unit_price, veg: l.is_veg ?? true, note: l.note ?? "" })),
  subtotal: i.subtotal, couponDiscount: i.coupon_discount, manualDiscount: i.manual_discount, taxRate: i.tax_rate, cgst: i.cgst, sgst: i.sgst, roundOff: i.round_off, grandTotal: i.grand_total,
  status: i.status, voidReason: i.void_reason, voidedBy: i.voided_by ? String(i.voided_by) : undefined, createdBy: String(i.created_by ?? ""), createdAt: i.created_at,
  payments: (i.payments ?? []).map((p: Raw) => ({ mode: p.mode, amount: p.amount, reference: p.reference ?? "", receivedBy: String(p.received_by ?? ""), paidAt: p.paid_at })), typeLabel: i.type_label ?? "", tableName: i.table_name,
});
