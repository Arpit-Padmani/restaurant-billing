import type { Role } from "../api/client";

export type Category = { id: string; name: string };
export type MenuItem = { id: string; categoryId: string; name: string; desc: string; price: number; veg: boolean; available: boolean };
export type TableRec = { id: string; name: string; capacity: number; zone: string };
export type Customer = { id: string; name: string; phone: string; email?: string; notes?: string; visits: number; spend: number; lastVisit?: string };

export type Coupon = {
  id: string; code: string; type: "flat" | "percent"; value: number; maxDiscount?: number | null; minOrder: number;
  validFrom: string; validTo: string; usageLimit: number; used: number; active: boolean;
};

export type KitchenStatus = "draft" | "pending" | "preparing" | "ready" | "served" | "cancelled";
export type OrderLine = { id: string; itemId: string; name: string; unitPrice: number; qty: number; note: string; veg: boolean; status: KitchenStatus; cancelReason?: string; sentAt?: string };
export type OrderType = "dine-in" | "takeaway" | "delivery";
export type DeliveryPlatform = "direct" | "zomato" | "swiggy" | "other";
export type Order = {
  id: string; no: number; type: OrderType; deliveryPlatform?: DeliveryPlatform; platformOrderId?: string; tableId?: string | null; status: "open" | "billed" | "paid" | "cancelled";
  cancelReason?: string; customerName: string; phone: string; address: string; customerId?: string | null; waiter: string; createdAt: string; lines: OrderLine[];
};

export type PayMode = "cash" | "upi" | "card";
export type Payment = { mode: PayMode; amount: number; reference: string; receivedBy: string; paidAt: string };
export type InvoiceLine = { name: string; qty: number; unitPrice: number; veg: boolean; note: string };
export type Invoice = {
  id: string; no: string; orderId?: string | null; orderNo?: number; customerId?: string | null; customerName: string; phone: string;
  couponCode?: string | null; lines: InvoiceLine[]; subtotal: number; couponDiscount: number; manualDiscount: number; taxRate: number;
  cgst: number; sgst: number; roundOff: number; grandTotal: number; status: "unpaid" | "partial" | "paid" | "void";
  voidReason?: string; voidedBy?: string; createdBy: string; createdAt: string; payments: Payment[]; typeLabel: string; tableName?: string;
};

export type StaffUser = { id: string; name: string; email: string; role: Role; active: boolean };
export type Settings = { name: string; address: string; phone: string; gstin: string; taxRate: number; invoicePrefix: string; upiId: string; branch: string };

export type AppState = {
  categories: Category[]; menu: MenuItem[]; tables: TableRec[]; customers: Customer[]; coupons: Coupon[];
  orders: Order[]; invoices: Invoice[]; staff: StaffUser[]; settings: Settings;
};
