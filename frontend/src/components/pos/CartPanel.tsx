import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import type { Order, OrderLine } from "../../data/types";
import { useAppData } from "../../data/AppData";
import { calculate } from "../../lib/billing";
import { rupees } from "../../lib/format";
import { Button } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { Pill, type Tone } from "../ui/Pill";
import { DietMark } from "../ui/DietMark";
import { Modal } from "../ui/Modal";
import { TextareaField } from "../ui/InputField";
import { CancelOrderModal } from "../orders/CancelOrderModal";
import { useToast } from "../ui/Toast";

const statusTone: Record<string, Tone> = { pending: "neutral", preparing: "occupied", ready: "free", served: "primary" };
const statusLabel: Record<string, string> = { pending: "Sent", preparing: "Preparing", ready: "Ready", served: "Served" };

type Props = {
  order: Order | null;
  title: string;
  customerName?: string;
  customerPhone?: string;
  onSend: () => void;
  onBill: () => void;
  onCancelled?: () => void;
  onLocalInc?: (itemId: string) => void;
  onLocalQty?: (lineId: string, delta: number) => void;
  onLocalNote?: (lineId: string, note: string) => void;
  sending?: boolean;
};

/** The order cart: used as the desktop right rail and inside the mobile sheet. */
export function CartPanel({ order, title, customerName, customerPhone, onSend, onBill, onCancelled, onLocalInc, onLocalQty, onLocalNote, sending }: Props) {
  const { user } = useAuth(); const toast = useToast();
  const { state, actions } = useAppData();
  const [cancelling, setCancelling] = useState<OrderLine | null>(null);
  const [cancellingOrder, setCancellingOrder] = useState(false);
  const [reason, setReason] = useState(""); const [reasonError, setReasonError] = useState("");
  const lines = (order?.lines ?? []).filter(l => l.status !== "cancelled");
  const subtotal = lines.reduce((t, l) => t + l.qty * l.unitPrice, 0); // drafts included: this is the live cart total
  const bill = calculate(subtotal, null, 0, state.settings.taxRate);
  const drafts = lines.filter(l => l.status === "draft").length;
  const isAdmin = user?.role === "admin";

  const isUnsentOrder = !!order && order.id === "__draft__";
  const dec = async (l: OrderLine) => {
    if (!order) return;
    if (isUnsentOrder && onLocalQty) { onLocalQty(l.id, -1); return; }
    if (!["draft", "pending"].includes(l.status)) { setCancelling(l); setReason(""); setReasonError(""); return; }
    const r = await actions.changeQty(order.id, l.id, -1); if (!r.ok) toast(r.error, "error");
  };
  const confirmCancel = async () => {
    if (!order || !cancelling) return;
    if (!reason.trim()) return setReasonError("Enter a reason for the cancellation.");
    const r = await actions.cancelLine(order.id, cancelling.id, reason.trim()); if (!r.ok) return toast(r.error, "error"); toast(`${cancelling.name} cancelled`); setCancelling(null);
  };

  const custName = (customerName ?? order?.customerName ?? "").trim();
  const custPhone = (customerPhone ?? order?.phone ?? "").trim();

  return <div className="flex flex-col gap-gutter-lg">
    <div className="flex flex-col gap-gutter-xs border-b border-outline-variant/60 pb-gutter-md">
      <div className="flex items-center justify-between">
        <div><h2 className="font-headline text-headline-md text-on-surface">Order Cart</h2><p className="font-label text-label-sm text-on-surface-variant">{title} · {lines.length} {lines.length === 1 ? "item" : "items"}</p></div>
      </div>
      {(custName || custPhone) && <div className="flex items-center gap-gutter-xs rounded-control bg-surface-low px-gutter-sm py-1.5 font-label text-label-sm text-on-surface">
        <Icon name="person" size={16} className="text-primary" />
        <span className="truncate font-semibold">{custName || "Customer"}</span>
        {custPhone && <span className="shrink-0 font-mono text-on-surface-variant">· {custPhone}</span>}
      </div>}
    </div>

    {lines.length === 0
      ? <p className="rounded-control border-[1.5px] border-dashed border-outline-variant p-gutter-lg text-center font-body text-body-md text-on-surface-variant">Tap a dish to add it to this order.</p>
      : <div className="flex flex-col gap-gutter-md">
        {lines.map(l => <div key={l.id} className="flex flex-col gap-gutter-sm rounded-control border border-outline-variant/60 bg-surface-low p-gutter-md">
          <div className="flex items-start justify-between gap-gutter-sm">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-gutter-xs"><DietMark veg={l.veg} /><span className="font-title text-title-md text-on-surface">{l.name}</span>{l.status !== "draft" && <Pill tone={statusTone[l.status]}>{statusLabel[l.status]}</Pill>}</div>
              {l.status === "draft"
                ? <input aria-label={`Kitchen note for ${l.name}`} value={l.note} onChange={e => { if (isUnsentOrder && onLocalNote) onLocalNote(l.id, e.target.value); else if (order) actions.setNote(order.id, l.id, e.target.value); }} placeholder="Add kitchen note..." className="mt-1 w-full rounded border border-outline-variant bg-surface-lowest px-2 py-1 font-body text-label-sm text-on-surface outline-none focus:border-primary" />
                : l.note && <p className="font-label text-label-sm text-on-surface-variant">Note: {l.note}</p>}
            </div>
            <span className="font-mono text-mono-md tabular-nums text-on-surface">{rupees(l.qty * l.unitPrice)}</span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-gutter-xs">
              <button type="button" aria-label={`Decrease ${l.name}`} onClick={() => dec(l)} className="inline-flex h-11 w-11 items-center justify-center rounded-control border-[1.5px] border-outline-variant bg-surface-lowest font-label text-label-lg hover:border-primary">−</button>
              <span className="w-8 text-center font-mono text-mono-md tabular-nums">{l.qty}</span>
              <button type="button" aria-label={`Increase ${l.name}`} onClick={() => { if (isUnsentOrder && onLocalInc) onLocalInc(l.itemId); else if (order) actions.addLine(order.id, l.itemId); }} className="inline-flex h-11 w-11 items-center justify-center rounded-control border-[1.5px] border-outline-variant bg-surface-lowest font-label text-label-lg hover:border-primary">+</button>
            </div>
            <span className="font-label text-label-sm text-on-surface-variant">{["draft", "pending"].includes(l.status) ? `${rupees(l.unitPrice)} each` : "Admin needed to reduce"}</span>
          </div>
        </div>)}
      </div>}

    <div className="flex flex-col gap-gutter-xs border-t border-outline-variant pt-gutter-md">
      <div className="flex justify-between"><span className="font-body text-body-md text-on-surface-variant">Subtotal</span><span className="font-mono text-mono-md tabular-nums">{rupees(bill.subtotal)}</span></div>
      <div className="flex justify-between"><span className="font-body text-body-md text-on-surface-variant">Est. GST ({state.settings.taxRate}%)</span><span className="font-mono text-mono-md tabular-nums">{rupees(bill.cgst + bill.sgst)}</span></div>
      <div className="flex items-center justify-between border-t border-outline-variant/60 pt-gutter-sm"><span className="font-title text-title-lg">Total</span><span className="font-mono text-mono-lg font-semibold tabular-nums">{rupees(bill.grandTotal)}</span></div>
    </div>

    <div className="flex flex-col gap-gutter-sm">
      <Button size="lg" full icon="skillet" loading={sending} disabled={!drafts} onClick={onSend}>{sending ? "Sending…" : `Send to kitchen${drafts ? ` (${drafts})` : ""}`}</Button>
      {lines.length === 0 && <p className="text-center font-label text-label-sm text-on-surface-variant">Add at least 1 menu item to create an order.</p>}
      <Button variant="secondary" full disabled={isUnsentOrder || !lines.some(l => l.status !== "draft")} onClick={onBill}>Proceed to billing</Button>
      {order && !isUnsentOrder && order.status === "open" && order.type !== "dine-in" && (
        <Button variant="secondary" full icon="cancel" className="!border-error/40 !text-error hover:!border-error hover:!bg-error-container/40" onClick={() => setCancellingOrder(true)}>
          Cancel order
        </Button>
      )}
    </div>

    <Modal open={!!cancelling} title="Cancel kitchen item?" onClose={() => setCancelling(null)} confirmLabel="Confirm cancel" danger hideConfirm={!isAdmin} onConfirm={confirmCancel}>
      <p className="font-body text-body-md text-on-surface-variant">{cancelling?.name} is already with the kitchen. {isAdmin ? "Enter a reason to cancel it. It is removed from the bill." : "Only an Admin can cancel it, with a reason. Please ask an Admin."}</p>
      {isAdmin && <TextareaField label="Cancellation reason" value={reason} onChange={e => { setReason(e.target.value); setReasonError(""); }} error={reasonError} placeholder="e.g. Guest changed mind before plating" />}
    </Modal>
    <CancelOrderModal order={cancellingOrder ? order : null} onClose={() => setCancellingOrder(false)} onCancelled={onCancelled} />
  </div>;
}
