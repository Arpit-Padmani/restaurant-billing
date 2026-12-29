import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { activeOrderForTable, useAppData } from "../data/AppData";
import type { OrderType } from "../data/types";
import { rupees } from "../lib/format";
import { Button } from "../components/ui/Button";
import { DietMark } from "../components/ui/DietMark";
import { FilterTabs } from "../components/ui/FilterTabs";
import { InputField, SelectField } from "../components/ui/InputField";
import { Modal } from "../components/ui/Modal";
import { Panel } from "../components/ui/Panel";
import { Pill } from "../components/ui/Pill";
import { SearchInput } from "../components/ui/SearchInput";
import { Sheet } from "../components/ui/Sheet";
import { useToast } from "../components/ui/Toast";
import { TopBarSlot } from "../components/layout/TopBar";
import { CartPanel } from "../components/pos/CartPanel";

const types: { value: OrderType; label: string }[] = [{ value: "dine-in", label: "Dine-in" }, { value: "takeaway", label: "Takeaway" }, { value: "delivery", label: "Delivery" }];

export function Pos() {
  const { user } = useAuth(); const navigate = useNavigate(); const toast = useToast();
  const [params, setParams] = useSearchParams();
  const { state, actions } = useAppData();
  const tableParam = params.get("table"); const typeParam = params.get("type") as OrderType | null;
  const orderParam = params.get("order");

  // The order being edited: explicit ?order, the table's open order, or one created on the first added dish.
  const [orderId, setOrderId] = useState<string | null>(null);
  const [type, setType] = useState<OrderType>(tableParam ? "dine-in" : typeParam ?? "dine-in");
  useEffect(() => {
    const t = tableParam ? activeOrderForTable(state.orders, tableParam) : undefined;
    const o = orderParam ? state.orders.find(x => x.id === orderParam) : t;
    setOrderId(o?.id ?? null); if (o) setType(o.type);
  }, [tableParam, orderParam]); // eslint-disable-line react-hooks/exhaustive-deps

  const order = state.orders.find(o => o.id === orderId) ?? null;
  const tableId = order?.tableId ?? tableParam;
  const table = state.tables.find(t => t.id === tableId);
  const locked = !!order?.lines.some(l => l.status !== "draft"); // can't change order type after the kitchen has it

  const [cat, setCat] = useState("all"); const [q, setQ] = useState("");
  const [cartOpen, setCartOpen] = useState(false); const [switchOpen, setSwitchOpen] = useState(false); const [dest, setDest] = useState("");
  const [delivery, setDelivery] = useState({ name: "", phone: "", address: "" });
  useEffect(() => { if (order) setDelivery({ name: order.customerName, phone: order.phone, address: order.address }); }, [order?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const items = useMemo(() => state.menu.filter(m => (cat === "all" || m.categoryId === cat) && m.name.toLowerCase().includes(q.trim().toLowerCase())), [state.menu, cat, q]);
  const label = type === "dine-in" ? (table ? `Table ${table.name}` : "No table selected") : type === "takeaway" ? "Takeaway" : "Delivery";

  const ensureOrder = async (): Promise<string | null> => {
    if (order) return order.id;
    const r = await actions.createOrder({ type, tableId: type === "dine-in" ? tableId : null });
    if (!r.ok) { toast(r.error, "error"); return null; }
    setOrderId(r.value); return r.value;
  };
  const add = async (itemId: string) => {
    if (type === "dine-in" && !tableId) { toast("Choose a table first.", "error"); setSwitchOpen(true); return; }
    const id = await ensureOrder(); if (id) actions.addLine(id, itemId);
  };
  const changeType = (t: OrderType) => {
    if (locked) return toast("The kitchen already has this order, so the type can't change.", "error");
    setType(t); if (order) void actions.updateOrder(order.id, { type: t, tableId: t === "dine-in" ? tableId : null }).then(r => { if (!r.ok) toast(r.error, "error"); });
  };
  const saveDelivery = (patch: Partial<typeof delivery>) => {
    const next = { ...delivery, ...patch }; setDelivery(next);
    if (order) void actions.updateOrder(order.id, { customerName: next.name, phone: next.phone, address: next.address });
  };
  const send = async () => {
    if (!order) return;
    if (type === "delivery" && (!delivery.name.trim() || delivery.phone.replace(/\D/g, "").length < 10 || !delivery.address.trim())) { toast("Add the customer's name, a 10-digit phone and the address for delivery.", "error"); return; }
    const sent = await actions.sendToKitchen(order.id); if (!sent.ok) return toast(sent.error, "error"); const n = sent.value; toast(n ? `${n} ${n === 1 ? "item" : "items"} sent to the kitchen` : "Nothing new to send");
    setCartOpen(false);
  };
  const bill = () => {
    if (!order) return;
    if (order.lines.some(l => l.status === "draft")) return toast("Send the new items to the kitchen before billing.", "error");
    navigate(`/billing/${order.id}`);
  };
  const confirmSwitch = async () => {
    if (!dest) return;
    if (order && tableId) { const r = await actions.transferOrder(tableId, dest); if (!r.ok) return toast(r.error, "error"); }
    setSwitchOpen(false); setParams({ table: dest }, { replace: true });
  };
  const freeTables = state.tables.filter(t => t.id === tableId || !activeOrderForTable(state.orders, t.id));
  const draftCount = order?.lines.filter(l => l.status === "draft").length ?? 0;
  const total = (order?.lines ?? []).filter(l => l.status !== "cancelled").reduce((t, l) => t + l.qty * l.unitPrice, 0);
  const itemCount = (order?.lines ?? []).filter(l => l.status !== "cancelled").length;

  return <>
    <TopBarSlot>
      <Pill tone="occupied">{label}{order ? ` · Order #${order.no}` : ""}</Pill>
      {type === "dine-in" && <Button variant="secondary" size="sm" onClick={() => { setDest(tableId ?? freeTables[0]?.id ?? ""); setSwitchOpen(true); }}>{table ? "Switch table" : "Select table"}</Button>}
    </TopBarSlot>

    <div className="grid grid-cols-1 items-start gap-gutter-xl pb-20 lg:grid-cols-[1fr_380px] lg:pb-0">
      <section className="flex min-w-0 flex-col gap-gutter-lg">
        <div className="flex flex-col items-stretch justify-between gap-gutter-md sm:flex-row sm:items-center">
          <div role="group" aria-label="Order type" className="flex items-center gap-gutter-xs rounded-control border-[1.5px] border-outline-variant bg-surface-container p-1">
            {types.map(t => <button key={t.value} type="button" aria-pressed={type === t.value} onClick={() => changeType(t.value)}
              className={`min-h-10 rounded-sm px-gutter-md font-label text-label-md ${type === t.value ? "bg-primary text-on-primary" : "text-on-surface hover:bg-surface-high"}`}>{t.label}</button>)}
          </div>
          <SearchInput value={q} onChange={setQ} placeholder="Search dishes (e.g. Paneer, Naan, Chai)..." />
        </div>

        {type === "delivery" && <Panel className="grid grid-cols-1 gap-gutter-md p-gutter-lg sm:grid-cols-3">
          <InputField label="Customer name" placeholder="e.g. Priya Nair" value={delivery.name} onChange={e => saveDelivery({ name: e.target.value })} />
          <InputField label="Phone number" type="tel" inputMode="numeric" placeholder="98450 12345" value={delivery.phone} onChange={e => saveDelivery({ phone: e.target.value })} />
          <InputField label="Delivery address" placeholder="12th Main, Indiranagar" value={delivery.address} onChange={e => saveDelivery({ address: e.target.value })} />
        </Panel>}

        <FilterTabs label="Menu categories" value={cat} onChange={setCat} tabs={[{ value: "all", label: "All" }, ...state.categories.map(c => ({ value: c.id, label: c.name }))]} />

        {items.length === 0
          ? <p className="rounded-card border-[1.5px] border-dashed border-outline-variant p-section text-center font-body text-body-md text-on-surface-variant">No dishes match your search.</p>
          : <div className="grid grid-cols-1 items-stretch gap-gutter-md sm:grid-cols-2 xl:grid-cols-3">
            {items.map(m => <article key={m.id} className={`flex h-full flex-col justify-between gap-gutter-md rounded-card border-[1.5px] border-outline-variant bg-surface-lowest p-gutter-lg transition-colors duration-100 ${m.available ? "hover:border-primary" : "opacity-60"}`}>
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-start justify-between gap-gutter-sm"><h2 className="font-title text-title-md text-on-surface">{m.name}</h2><DietMark veg={m.veg} /></div>
                <p className="font-body text-body-md text-on-surface-variant">{m.desc}</p>
              </div>
              <div className="flex items-center justify-between gap-gutter-sm border-t border-outline-variant/50 pt-gutter-sm">
                <span className="font-mono text-mono-md tabular-nums text-on-surface">{rupees(m.price)}</span>
                {m.available ? <Button icon="add" aria-label={`Add ${m.name}`} onClick={() => add(m.id)}>Add</Button> : <Pill>Out of stock</Pill>}
              </div>
            </article>)}
          </div>}
      </section>

      <Panel as="aside" className="sticky top-20 hidden p-gutter-lg lg:block">
        <CartPanel order={order} title={label} onSend={send} onBill={bill} />
      </Panel>
    </div>

    <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-gutter-md border-t-[1.5px] border-outline-variant bg-surface-lowest px-gutter-lg py-gutter-md lg:hidden print:hidden">
      <div><p className="font-label text-label-sm text-on-surface-variant">{label} · {itemCount} {itemCount === 1 ? "item" : "items"}</p><p className="font-mono text-mono-lg tabular-nums text-on-surface">{rupees(total)}</p></div>
      <div className="flex gap-gutter-sm">
        <Button variant="secondary" onClick={() => setCartOpen(true)}>View cart</Button>
        <Button size="lg" disabled={!draftCount} onClick={send}>Send to kitchen</Button>
      </div>
    </div>
    <Sheet open={cartOpen} title="Your order" onClose={() => setCartOpen(false)}><CartPanel order={order} title={label} onSend={send} onBill={bill} /></Sheet>

    <Modal open={switchOpen} title={table ? "Switch table" : "Select table"} onClose={() => setSwitchOpen(false)} confirmLabel="Confirm" confirmDisabled={!dest} onConfirm={confirmSwitch}>
      <SelectField label="Free table" value={dest} onChange={e => setDest(e.target.value)}>
        {freeTables.map(t => <option key={t.id} value={t.id}>{t.name} ({t.capacity} Seats · {t.zone})</option>)}
      </SelectField>
    </Modal>
  </>;
}
