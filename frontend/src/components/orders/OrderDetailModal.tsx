import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { invoiceForOrder, orderSubtotal, useAppData } from "../../data/AppData";
import type { DeliveryPlatform, Invoice, Order } from "../../data/types";
import { fmtDateTimeLong, fmtPhone, rupees } from "../../lib/format";
import { downloadInvoicePdf } from "../../lib/invoicePdf";
import { Button, IconButton } from "../ui/Button";
import { DietMark } from "../ui/DietMark";
import { Icon } from "../ui/Icon";
import { Pill, type Tone } from "../ui/Pill";
import { CancelOrderModal } from "./CancelOrderModal";

export const orderStatusTone = (s: Order["status"]): Tone =>
  s === "paid" ? "free" : s === "billed" ? "billed" : s === "cancelled" ? "error" : "occupied";

export const orderStatusLabel = (s: Order["status"]) =>
  s[0].toUpperCase() + s.slice(1);

export const platformDisplay = (p?: DeliveryPlatform) =>
  p === "zomato" ? "Zomato" : p === "swiggy" ? "Swiggy" : p === "other" ? "Other" : "Direct";

export function orderSourceLabel(o: Order, tables: { id: string; name: string }[]) {
  if (o.type === "dine-in") {
    const t = tables.find(x => x.id === o.tableId);
    return t ? `Table ${t.name}` : "Dine-in";
  }
  if (o.type === "takeaway") return "Takeaway";
  const plat = o.deliveryPlatform && o.deliveryPlatform !== "direct" ? ` · ${platformDisplay(o.deliveryPlatform)}` : "";
  return `Delivery${plat}`;
}

export function orderAmount(o: Order, invoices: Invoice[]) {
  const inv = invoiceForOrder(invoices, o.id);
  return inv ? inv.grandTotal : orderSubtotal(o);
}

const lineStatusTone: Record<string, Tone> = {
  draft: "neutral",
  pending: "neutral",
  preparing: "occupied",
  ready: "free",
  served: "primary",
  cancelled: "error",
};

type Props = { order: Order | null; onClose: () => void; onChanged?: () => void };

export function OrderDetailModal({ order, onClose, onChanged }: Props) {
  const { state } = useAppData();
  const { user } = useAuth();
  const canBill = user?.role === "admin" || user?.role === "cashier";
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (!order || cancelling) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [order, onClose, cancelling]);

  if (!order) return null;

  const inv = invoiceForOrder(state.invoices, order.id);
  const voidedInvs = state.invoices.filter(i => i.orderId === order.id && i.status === "void");
  const sub = orderSubtotal(order);
  const source = orderSourceLabel(order, state.tables);
  const liveCount = order.lines.filter(l => l.status !== "cancelled").reduce((t, l) => t + l.qty, 0);
  const paidAmt = inv ? inv.payments.reduce((t, p) => t + p.amount, 0) : 0;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-background/40 p-gutter-lg print:hidden"
      onMouseDown={e => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Order #${order.no} details`}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-card border-[1.5px] border-outline-variant bg-surface-lowest text-on-surface"
      >
        {/* Header */}
        <header className="flex items-start justify-between gap-gutter-md border-b-[1.5px] border-outline-variant bg-surface-low px-gutter-lg py-gutter-md">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <h2 className="font-headline text-headline-md">Order #{order.no}</h2>
              <Pill tone={orderStatusTone(order.status)}>{orderStatusLabel(order.status)}</Pill>
              <Pill tone="neutral">{source}</Pill>
              {order.platformOrderId && <Pill tone="billed">#{order.platformOrderId}</Pill>}
            </div>
            <p className="font-body text-label-md text-on-surface-variant">
              {fmtDateTimeLong(order.createdAt)}
              {order.waiter ? ` · Staff: ${order.waiter}` : ""}
            </p>
          </div>
          <IconButton icon="close" label="Close" onClick={onClose} />
        </header>

        {/* Body */}
        <div className="flex flex-1 flex-col gap-gutter-lg overflow-y-auto p-gutter-lg">
          {order.status === "cancelled" && (
            <div className="rounded-control border-[1.5px] border-error bg-error-container p-gutter-md text-on-error-container">
              <p className="font-label text-label-md">Order Cancelled</p>
              {order.cancelReason && <p className="font-body text-body-md">{order.cancelReason}</p>}
            </div>
          )}

          {(order.customerName || order.phone || order.address) && (
            <section className="grid grid-cols-1 gap-gutter-sm rounded-control border border-outline-variant/60 bg-surface-low p-gutter-md sm:grid-cols-3">
              <div>
                <p className="font-label text-label-sm text-on-surface-variant">Customer</p>
                <p className="font-title text-title-md">{order.customerName || "Walk-in"}</p>
              </div>
              {order.phone && (
                <div>
                  <p className="font-label text-label-sm text-on-surface-variant">Phone</p>
                  <p className="font-mono text-mono-md">{fmtPhone(order.phone)}</p>
                </div>
              )}
              {order.address && (
                <div className="sm:col-span-3">
                  <p className="font-label text-label-sm text-on-surface-variant">Delivery Address</p>
                  <p className="font-body text-body-md">{order.address}</p>
                </div>
              )}
            </section>
          )}

          {/* Items */}
          <section className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <h3 className="font-title text-title-md">Items ({liveCount})</h3>
              <span className="font-mono text-mono-sm text-on-surface-variant">Subtotal {rupees(sub)}</span>
            </div>
            {order.lines.length === 0 ? (
              <p className="rounded-control border border-dashed border-outline-variant p-gutter-md text-center font-body text-body-md text-on-surface-variant">
                No items added to this order yet.
              </p>
            ) : (
              <div className="divide-y divide-outline-variant/60 overflow-hidden rounded-control border border-outline-variant">
                {order.lines.map(l => (
                  <div
                    key={l.id}
                    className={`flex items-start justify-between gap-gutter-md px-gutter-md py-gutter-sm ${
                      l.status === "cancelled" ? "bg-surface-low opacity-60" : ""
                    }`}
                  >
                    <div className="flex min-w-0 items-start gap-gutter-sm">
                      <span className="pt-0.5">
                        <DietMark veg={l.veg} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-gutter-xs">
                          <span
                            className={`font-title text-title-md ${
                              l.status === "cancelled" ? "line-through" : ""
                            }`}
                          >
                            {l.qty}× {l.name}
                          </span>
                          <Pill tone={lineStatusTone[l.status] ?? "neutral"}>
                            {l.status === "pending" ? "Sent" : l.status[0].toUpperCase() + l.status.slice(1)}
                          </Pill>
                        </div>
                        {l.note && <p className="font-label text-label-sm text-on-surface-variant">Note: {l.note}</p>}
                        {l.cancelReason && (
                          <p className="font-label text-label-sm text-error">Cancelled: {l.cancelReason}</p>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className={`font-mono text-mono-md tabular-nums ${l.status === "cancelled" ? "line-through" : ""}`}>
                        {rupees(l.qty * l.unitPrice)}
                      </p>
                      <p className="font-label text-label-sm text-on-surface-variant">{rupees(l.unitPrice)} ea</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Linked invoice */}
          {inv && (
            <section className="flex flex-col gap-gutter-sm rounded-control border-[1.5px] border-outline-variant bg-surface-low p-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-xs">
                  <Icon name="receipt_long" size={18} className="text-primary" />
                  <h3 className="font-title text-title-md">Invoice {inv.no}</h3>
                </div>
                <Pill tone={inv.status === "paid" ? "free" : inv.status === "void" ? "error" : "billed"}>
                  {inv.status === "partial" ? "Part paid" : inv.status[0].toUpperCase() + inv.status.slice(1)}
                </Pill>
              </div>
              <dl className="grid grid-cols-2 gap-x-gutter-lg gap-y-1 text-body-md sm:grid-cols-3">
                <div className="flex justify-between gap-2">
                  <dt className="text-on-surface-variant">Subtotal</dt>
                  <dd className="font-mono tabular-nums">{rupees(inv.subtotal)}</dd>
                </div>
                {inv.couponDiscount > 0 && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-primary">Coupon{inv.couponCode ? ` (${inv.couponCode})` : ""}</dt>
                    <dd className="font-mono tabular-nums text-primary">−{rupees(inv.couponDiscount)}</dd>
                  </div>
                )}
                {inv.manualDiscount > 0 && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-on-surface-variant">Discount</dt>
                    <dd className="font-mono tabular-nums">−{rupees(inv.manualDiscount)}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <dt className="text-on-surface-variant">GST ({inv.taxRate}%)</dt>
                  <dd className="font-mono tabular-nums">{rupees(inv.cgst + inv.sgst)}</dd>
                </div>
                <div className="flex justify-between gap-2 font-bold">
                  <dt>Grand Total</dt>
                  <dd className="font-mono tabular-nums">{rupees(inv.grandTotal)}</dd>
                </div>
                {inv.status !== "void" && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-on-surface-variant">Paid</dt>
                    <dd className="font-mono tabular-nums">{rupees(paidAmt)}</dd>
                  </div>
                )}
              </dl>
              {inv.payments.length > 0 && (
                <div className="flex flex-wrap gap-gutter-xs border-t border-outline-variant/60 pt-gutter-sm">
                  {inv.payments.map((p, i) => (
                    <Pill key={i} tone="neutral">
                      {p.mode.toUpperCase()} {rupees(p.amount)}
                      {p.reference ? ` · ${p.reference}` : ""}
                    </Pill>
                  ))}
                </div>
              )}
            </section>
          )}

          {voidedInvs.length > 0 && (
            <p className="font-label text-label-sm text-on-surface-variant">
              Previous voided bill{voidedInvs.length > 1 ? "s" : ""}: {voidedInvs.map(v => `${v.no} (${v.voidReason || "voided"})`).join(", ")}
            </p>
          )}
        </div>

        {/* Footer actions */}
        <footer className="flex flex-wrap items-center justify-end gap-gutter-sm border-t-[1.5px] border-outline-variant bg-surface-low px-gutter-lg py-gutter-md">
          {order.status === "open" && (
            <>
              <Button variant="secondary" icon="cancel" className="!border-error/40 !text-error hover:!border-error hover:!bg-error-container/40" onClick={() => setCancelling(true)}>
                Cancel order
              </Button>
              <Link to={order.tableId ? `/pos?table=${order.tableId}` : `/pos?order=${order.id}`} onClick={onClose}>
                <Button variant="secondary" icon="edit">Open order</Button>
              </Link>
            </>
          )}
          {canBill && order.status === "open" && liveCount > 0 && (
            <Link to={`/billing/${order.id}`} onClick={onClose}>
              <Button icon="receipt_long">Go to billing</Button>
            </Link>
          )}
          {canBill && inv && (inv.status === "unpaid" || inv.status === "partial") && (
            <Link to={`/payment/${inv.id}`} onClick={onClose}>
              <Button variant="billed" icon="payments">Collect payment</Button>
            </Link>
          )}
          {canBill && inv && (
            <>
              <Button variant="secondary" icon="download" onClick={() => downloadInvoicePdf(inv, state.settings)}>
                Download PDF
              </Button>
              <Link to={`/receipt/${inv.id}`} onClick={onClose}>
                <Button icon="receipt_long">View receipt</Button>
              </Link>
            </>
          )}
          <Button variant="ghost" onClick={onClose}>Close</Button>
        </footer>
      </div>
      <CancelOrderModal order={cancelling ? order : null} onClose={() => setCancelling(false)} onCancelled={() => { onChanged?.(); onClose(); }} />
    </div>,
    document.body,
  );
}
