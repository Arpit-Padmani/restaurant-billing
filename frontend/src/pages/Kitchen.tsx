import { useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useAppData } from "../data/AppData";
import type { KitchenStatus, Order, OrderLine } from "../data/types";
import { minutesSince } from "../lib/format";
import { Button } from "../components/ui/Button";
import { FilterTabs } from "../components/ui/FilterTabs";
import { Modal } from "../components/ui/Modal";
import { Panel } from "../components/ui/Panel";
import { Pill } from "../components/ui/Pill";
import { TextareaField } from "../components/ui/InputField";
import { useToast } from "../components/ui/Toast";
import { TopBarSlot } from "../components/layout/TopBar";

type Stage = "pending" | "preparing" | "ready";
const order_: Stage[] = ["pending", "preparing", "ready"];
const head = { pending: "bg-status-occupied-bg text-on-status-occupied-bg", preparing: "bg-status-billed-bg text-on-status-billed-bg", ready: "bg-status-free-bg text-on-status-free-bg" };
const chip = { pending: "bg-status-occupied text-on-status-occupied", preparing: "bg-status-billed text-on-status-billed", ready: "bg-status-free text-on-status-free" };
const action: Record<Stage, { label: string; to: KitchenStatus }> = { pending: { label: "Start preparing", to: "preparing" }, preparing: { label: "Mark ready", to: "ready" }, ready: { label: "Mark served", to: "served" } };

type Ticket = { order: Order; stage: Stage; lines: OrderLine[]; since: string };

export function Kitchen() {
  const { user } = useAuth(); const toast = useToast();
  const { state, actions } = useAppData();
  const [filter, setFilter] = useState<"all" | Stage>("all");
  const [, tick] = useState(0);
  const [cancel, setCancel] = useState<{ order: Order; line: OrderLine } | null>(null);
  const [reason, setReason] = useState(""); const [err, setErr] = useState("");
  const [advancingId, setAdvancingId] = useState<string | null>(null);
  const isAdmin = user?.role === "admin";

  // One ticket per order; its stage is the earliest stage any live line is still at.
  const tickets = useMemo<Ticket[]>(() => state.orders.flatMap(o => {
    const live = o.lines.filter(l => ["pending", "preparing", "ready"].includes(l.status));
    if (!live.length || o.status === "cancelled") return [];
    const stage = order_.find(s => live.some(l => l.status === s))!;
    const since = live.map(l => l.sentAt ?? o.createdAt).sort()[0];
    return [{ order: o, stage, lines: live, since }];
  }).sort((a, b) => a.since.localeCompare(b.since)), [state.orders]);

  const count = (s: Stage) => tickets.filter(t => t.stage === s).length;
  const visible = tickets.filter(t => filter === "all" || t.stage === filter);
  const platformTag = (o: Order) => o.deliveryPlatform === "zomato" ? "Zomato" : o.deliveryPlatform === "swiggy" ? "Swiggy" : o.deliveryPlatform === "other" ? "Other" : "Delivery";
  const where = (o: Order) => (o.type === "dine-in" ? `Table ${state.tables.find(t => t.id === o.tableId)?.name ?? "—"}` : o.type === "delivery" ? `${platformTag(o)}${o.platformOrderId ? ` #${o.platformOrderId}` : ` #D-${o.no}`}` : `Takeaway #T-${o.no}`);

  const advance = async (t: Ticket) => { setAdvancingId(t.order.id); try { const r = await actions.setLineStatuses(t.order.id, t.stage as KitchenStatus, action[t.stage].to); if (!r.ok) return toast(r.error, "error"); toast(`${where(t.order)}: ${action[t.stage].label.toLowerCase()}`); } finally { setAdvancingId(null); } };
  const confirmCancel = async () => {
    if (!cancel) return; if (!reason.trim()) return setErr("Enter a reason for the cancellation.");
    const r = await actions.cancelLine(cancel.order.id, cancel.line.id, reason.trim()); if (!r.ok) return toast(r.error, "error"); toast(`${cancel.line.name} cancelled`); setCancel(null); setReason("");
  };

  return <>
    <TopBarSlot>
      <Pill tone="occupied">{tickets.length} Active {tickets.length === 1 ? "Ticket" : "Tickets"}</Pill>
      <Button variant="secondary" icon="refresh" onClick={() => tick(n => n + 1)}>Refresh</Button>
    </TopBarSlot>

    <FilterTabs label="Order status filter" value={filter} onChange={setFilter} tabs={[
      { value: "all", label: "All", count: tickets.length }, { value: "pending", label: "Pending", count: count("pending") },
      { value: "preparing", label: "Preparing", count: count("preparing") }, { value: "ready", label: "Ready", count: count("ready") }]} />

    {visible.length === 0
      ? <p className="rounded-card border-[1.5px] border-dashed border-outline-variant p-section text-center font-body text-body-md text-on-surface-variant">No tickets here. New orders appear when they are sent to the kitchen.</p>
      : <div className="grid grid-cols-1 items-stretch gap-gutter-lg md:grid-cols-2 xl:grid-cols-3">
        {visible.map(t => { const wait = minutesSince(t.since); return <Panel as="article" key={t.order.id} className="flex h-full flex-col justify-between overflow-hidden">
          <div>
            <div className={`flex items-center justify-between gap-gutter-sm border-b-[1.5px] border-outline-variant px-gutter-lg py-gutter-md ${head[t.stage]}`}>
              <div><p className="font-headline text-title-lg">{where(t.order)} · #{t.order.no}</p><p className="font-label text-label-sm">{t.order.type === "dine-in" ? `Dine-in${t.order.customerName ? ` · ${t.order.customerName}` : ""}` : t.order.type === "delivery" ? `Delivery${t.order.deliveryPlatform && t.order.deliveryPlatform !== "direct" ? ` (${platformTag(t.order)})` : ""}${t.order.customerName || t.order.address ? ` · ${t.order.customerName || t.order.address}` : ""}` : `Takeaway${t.order.customerName ? ` · ${t.order.customerName}` : ""}`} · Waiter: {t.order.waiter.split(" ")[0]}</p></div>
              <div className="flex flex-col items-end gap-1">
                <span className={`rounded-full px-2.5 py-0.5 font-label text-label-sm capitalize ${chip[t.stage]}`}>{t.stage}</span>
                <span className={`font-mono text-mono-sm font-semibold ${wait > 15 ? "text-error" : ""}`}>Wait: {String(wait).padStart(2, "0")}m</span>
              </div>
            </div>
            <ul className="divide-y divide-outline-variant/60 p-gutter-lg">
              {t.lines.map(l => <li key={l.id} className="flex items-start justify-between gap-gutter-sm py-gutter-sm">
                <div className="flex items-start gap-gutter-sm"><span className="font-mono text-mono-md font-bold text-on-surface">{l.qty}×</span>
                  <div><p className="font-title text-title-md text-on-surface">{l.name}</p>{l.note && <p className="font-label text-label-sm text-tertiary">Note: {l.note}</p>}
                    {l.status !== t.stage && <p className="font-label text-label-sm text-on-surface-variant capitalize">{l.status}</p>}</div></div>
                {isAdmin && l.status !== "ready" && <Button variant="secondary" size="sm" className="shrink-0 !border-error/40 !text-error" onClick={() => { setCancel({ order: t.order, line: l }); setReason(""); setErr(""); }}>Cancel item</Button>}
              </li>)}
            </ul>
          </div>
          <div className="p-gutter-lg pt-0"><Button variant={t.stage === "ready" ? "outline" : "primary"} full size="lg" loading={advancingId === t.order.id} onClick={() => advance(t)}>{action[t.stage].label}</Button></div>
        </Panel>; })}
      </div>}

    <Modal open={!!cancel} title="Cancel kitchen item?" onClose={() => setCancel(null)} confirmLabel="Confirm cancel" danger onConfirm={confirmCancel}>
      <p className="font-body text-body-md text-on-surface-variant">Cancelling "{cancel?.line.name}" ({cancel && where(cancel.order)}) after the kitchen started needs an Admin reason. It is removed from the bill.</p>
      <TextareaField label="Cancellation reason" value={reason} onChange={e => { setReason(e.target.value); setErr(""); }} error={err} placeholder="e.g. Guest changed order, ingredient unavailable..." />
    </Modal>
  </>;
}
