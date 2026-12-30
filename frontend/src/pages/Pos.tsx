import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { activeOrderForTable, activeOrderStatuses, useAppData } from "../data/AppData";
import type { DeliveryPlatform, Order, OrderLine, OrderType } from "../data/types";
import { rupees } from "../lib/format";
import { Button } from "../components/ui/Button";
import { DietMark } from "../components/ui/DietMark";
import { FilterTabs } from "../components/ui/FilterTabs";
import { Icon } from "../components/ui/Icon";
import { InputField, SelectField } from "../components/ui/InputField";
import { Modal } from "../components/ui/Modal";
import { Panel } from "../components/ui/Panel";
import { Pill } from "../components/ui/Pill";
import { SearchInput } from "../components/ui/SearchInput";
import { Sheet } from "../components/ui/Sheet";
import { useToast } from "../components/ui/Toast";
import { usePageTitle } from "../components/layout/PageTitle";
import { TopBarSlot } from "../components/layout/TopBar";
import { CartPanel } from "../components/pos/CartPanel";

const COUNTER_TYPES: { value: "takeaway" | "delivery"; label: string; icon: string; desc: string }[] = [
  { value: "takeaway", label: "Takeaway", icon: "takeout_dining", desc: "Counter pickup" },
  { value: "delivery", label: "Delivery", icon: "moped", desc: "Zomato, Swiggy & direct" },
];

const PLATFORMS: { value: DeliveryPlatform; label: string; dot: string }[] = [
  { value: "zomato", label: "Zomato", dot: "bg-[#e23744]" },
  { value: "swiggy", label: "Swiggy", dot: "bg-[#fc8019]" },
  { value: "direct", label: "Direct / Own", dot: "bg-primary" },
  { value: "other", label: "Other", dot: "bg-outline" },
];

export const platformLabel = (p?: DeliveryPlatform) =>
  p === "zomato" ? "Zomato" : p === "swiggy" ? "Swiggy" : p === "other" ? "Other" : "Direct";

const deliveryTitle = (o?: { deliveryPlatform?: DeliveryPlatform; platformOrderId?: string } | null) => {
  const p = o?.deliveryPlatform;
  const id = o?.platformOrderId?.trim();
  const base = p && p !== "direct" ? `Delivery · ${platformLabel(p)}` : "Delivery";
  return id ? `${base} #${id}` : base;
};

export function Pos() {
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const { state, actions } = useAppData();

  const tableParam = params.get("table");
  const rawType = params.get("type");
  const typeParam: "takeaway" | "delivery" | null =
    rawType === "delivery" ? "delivery" : rawType === "takeaway" ? "takeaway" : null;
  const orderParam = params.get("order");

  // Active order being edited: explicit ?order, table's open order, or created on first added dish.
  const [orderId, setOrderId] = useState<string | null>(null);
  const [type, setType] = useState<OrderType>(tableParam ? "dine-in" : typeParam ?? "takeaway");
  const [details, setDetails] = useState<{
    deliveryPlatform: DeliveryPlatform;
    platformOrderId: string;
    name: string;
    phone: string;
    address: string;
  }>({ deliveryPlatform: "zomato", platformOrderId: "", name: "", phone: "", address: "" });

  useEffect(() => {
    const t = tableParam ? activeOrderForTable(state.orders, tableParam) : undefined;
    const o = orderParam ? state.orders.find(x => x.id === orderParam) : t;
    setOrderId(o?.id ?? null);
    if (o) {
      setType(o.type);
    } else if (tableParam) {
      setType("dine-in");
    } else {
      setType(typeParam ?? "takeaway");
      setDetails({ deliveryPlatform: "zomato", platformOrderId: "", name: "", phone: "", address: "" });
    }
  }, [tableParam, orderParam, typeParam]); // eslint-disable-line react-hooks/exhaustive-deps

  const order = state.orders.find(o => o.id === orderId) ?? null;
  const tableId = order?.tableId ?? tableParam;
  const table = state.tables.find(t => t.id === tableId);
  const isDineIn = Boolean(tableParam || order?.type === "dine-in");
  const locked = !!order?.lines.some(l => l.status !== "draft"); // can't change order type after kitchen has it

  usePageTitle(isDineIn && table ? `Table ${table.name}` : null);

  useEffect(() => {
    if (order) {
      setDetails({
        deliveryPlatform: order.deliveryPlatform ?? "direct",
        platformOrderId: order.platformOrderId ?? "",
        name: order.customerName,
        phone: order.phone,
        address: order.address,
      });
    }
  }, [order?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const [cat, setCat] = useState("all");
  const [q, setQ] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [pendingLines, setPendingLines] = useState<OrderLine[]>([]);
  const localSeq = useRef(0);
  const [detailsErr, setDetailsErr] = useState("");
  const detailsPanelRef = useRef<HTMLDivElement>(null);
  const [switchOpen, setSwitchOpen] = useState(false);
  const [dest, setDest] = useState("");

  const activeCounterOrders = useMemo(
    () =>
      state.orders.filter(
        o => o.type !== "dine-in" && activeOrderStatuses.includes(o.status as "open" | "billed"),
      ),
    [state.orders],
  );

  const items = useMemo(
    () =>
      state.menu.filter(
        m => (cat === "all" || m.categoryId === cat) && m.name.toLowerCase().includes(q.trim().toLowerCase()),
      ),
    [state.menu, cat, q],
  );

  const label = isDineIn
    ? table
      ? `Table ${table.name}`
      : "Dine-in"
    : type === "takeaway"
      ? "Takeaway"
      : deliveryTitle(details);

  const isAggregator = type === "delivery" && details.deliveryPlatform !== "direct";

  const addLocalLine = (itemId: string) => {
    const it = state.menu.find(m => m.id === itemId);
    if (!it || !it.available) return;
    setPendingLines(prev => {
      const same = prev.find(l => l.itemId === itemId && !l.note);
      if (same) return prev.map(l => (l === same ? { ...l, qty: l.qty + 1 } : l));
      return [
        ...prev,
        {
          id: `local-${++localSeq.current}`,
          itemId,
          name: it.name,
          unitPrice: it.price,
          qty: 1,
          note: "",
          veg: it.veg,
          status: "draft",
        },
      ];
    });
  };

  const changeLocalQty = (lineId: string, delta: number) => {
    setPendingLines(prev =>
      prev.flatMap(l => (l.id !== lineId ? [l] : l.qty + delta <= 0 ? [] : [{ ...l, qty: l.qty + delta }])),
    );
  };

  const setLocalNote = (lineId: string, note: string) => {
    setPendingLines(prev => prev.map(l => (l.id === lineId ? { ...l, note } : l)));
  };

  const add = async (itemId: string) => {
    if (isDineIn && !tableId) {
      toast("Choose a table first.", "error");
      setSwitchOpen(true);
      return;
    }
    if (order) {
      actions.addLine(order.id, itemId);
      return;
    }
    // Keep new-order items local until "Send to kitchen" so no empty order is ever created in DB.
    addLocalLine(itemId);
  };

  const changeType = (t: "takeaway" | "delivery") => {
    if (locked) return toast("The kitchen already has this order, so the type can't change.", "error");
    setType(t);
    setDetailsErr("");
    if (order) {
      void actions
        .updateOrder(order.id, {
          type: t,
          tableId: null,
          deliveryPlatform: t === "delivery" ? details.deliveryPlatform : "direct",
          platformOrderId: t === "delivery" ? details.platformOrderId.trim() : "",
        })
        .then(r => {
          if (!r.ok) toast(r.error, "error");
        });
    } else {
      setParams({ type: t }, { replace: true });
    }
  };

  const persistDetails = (patch?: Partial<typeof details>) => {
    const next = patch ? { ...details, ...patch } : details;
    if (!order || order.status !== "open") return;
    const nextPlatform = type === "delivery" ? next.deliveryPlatform : "direct";
    const nextPlatformId = type === "delivery" ? next.platformOrderId.trim() : "";
    const nextName = next.name.trim();
    const nextPhone = next.phone.trim();
    const nextAddress = next.address.trim();
    // Skip redundant PATCH when nothing changed so clicking away from an input doesn't fire an unnecessary API call.
    if (
      (order.deliveryPlatform ?? "direct") === nextPlatform &&
      (order.platformOrderId ?? "") === nextPlatformId &&
      (order.customerName ?? "") === nextName &&
      (order.phone ?? "") === nextPhone &&
      (order.address ?? "") === nextAddress
    ) {
      return;
    }
    void actions.updateOrder(
      order.id,
      {
        deliveryPlatform: nextPlatform,
        platformOrderId: nextPlatformId,
        customerName: nextName,
        phone: nextPhone,
        address: nextAddress,
      },
      { silent: true },
    );
  };

  const setPlatform = (p: DeliveryPlatform) => {
    const next = { ...details, deliveryPlatform: p };
    setDetails(next);
    setDetailsErr("");
    persistDetails({ deliveryPlatform: p });
  };

  const startNewOrder = (t: "takeaway" | "delivery" = type === "delivery" ? "delivery" : "takeaway") => {
    setOrderId(null);
    setPendingLines([]);
    setType(t);
    setDetailsErr("");
    setDetails({ deliveryPlatform: "zomato", platformOrderId: "", name: "", phone: "", address: "" });
    setParams({ type: t }, { replace: true });
  };

  const openOrder = (o: Order) => {
    setPendingLines([]);
    setParams({ order: o.id }, { replace: true });
  };

  const send = async () => {
    const draftLines = order ? order.lines.filter(l => l.status === "draft") : pendingLines;
    if (!draftLines.length) {
      toast("Add at least 1 menu item to create an order.", "error");
      return;
    }
    if (type === "takeaway") {
      const hasName = details.name.trim().length > 0;
      const phoneDigits = details.phone.replace(/\D/g, "");
      const hasValidPhone = phoneDigits.length >= 10;
      if (!hasName && !hasValidPhone) {
        const msg = phoneDigits.length > 0
          ? "Enter a valid 10-digit phone number or a customer name for takeaway."
          : "Enter either customer name or phone number for takeaway order.";
        setDetailsErr(msg);
        toast(msg, "error");
        detailsPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      if (phoneDigits.length > 0 && phoneDigits.length < 10) {
        const msg = "Phone number must be 10 digits.";
        setDetailsErr(msg);
        toast(msg, "error");
        detailsPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
    }
    if (type === "delivery") {
      if (isAggregator) {
        if (!details.platformOrderId.trim()) {
          const msg = `Enter the ${platformLabel(details.deliveryPlatform)} order ID.`;
          setDetailsErr(msg);
          toast(msg, "error");
          detailsPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
          return;
        }
      } else if (
        !details.name.trim() ||
        details.phone.replace(/\D/g, "").length < 10 ||
        !details.address.trim()
      ) {
        const msg = "Add the customer's name, a 10-digit phone and the address for direct delivery.";
        setDetailsErr(msg);
        toast(msg, "error");
        detailsPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
    }
    setDetailsErr("");
    setSending(true);
    try {
      if (!order) {
        const r = await actions.createOrder({
          type: isDineIn ? "dine-in" : type,
          tableId: isDineIn ? tableId : null,
          deliveryPlatform: type === "delivery" ? details.deliveryPlatform : "direct",
          platformOrderId: type === "delivery" ? details.platformOrderId.trim() : "",
          customerName: details.name.trim(),
          phone: details.phone.trim(),
          address: details.address.trim(),
          items: pendingLines.map(l => ({ itemId: l.itemId, qty: l.qty, note: l.note })),
        });
        if (!r.ok) return toast(r.error, "error");
        const count = pendingLines.length;
        setPendingLines([]);
        setOrderId(r.value);
        if (!isDineIn) setParams({ order: r.value }, { replace: true });
        toast(`Order created · ${count} ${count === 1 ? "item" : "items"} sent to kitchen`);
        setCartOpen(false);
        return;
      }
      if (order.status === "open") {
        const upd = await actions.updateOrder(order.id, {
          deliveryPlatform: type === "delivery" ? details.deliveryPlatform : "direct",
          platformOrderId: type === "delivery" ? details.platformOrderId.trim() : "",
          customerName: details.name.trim(),
          phone: details.phone.trim(),
          address: details.address.trim(),
        });
        if (!upd.ok) return toast(upd.error, "error");
      }
      const sent = await actions.sendToKitchen(order.id);
      if (!sent.ok) return toast(sent.error, "error");
      const n = sent.value;
      toast(n ? `${n} ${n === 1 ? "item" : "items"} sent to the kitchen` : "Nothing new to send");
      setCartOpen(false);
    } finally {
      setSending(false);
    }
  };

  const bill = () => {
    if (!order) return;
    if (order.lines.some(l => l.status === "draft")) {
      return toast("Send the new items to the kitchen before billing.", "error");
    }
    navigate(`/billing/${order.id}`);
  };

  const confirmSwitch = async () => {
    if (!dest) return;
    if (order && tableId) {
      const r = await actions.transferOrder(tableId, dest);
      if (!r.ok) return toast(r.error, "error");
    }
    setSwitchOpen(false);
    setParams({ table: dest }, { replace: true });
  };

  const displayOrder: Order | null =
    order ??
    (pendingLines.length > 0
      ? {
          id: "__draft__",
          no: 0,
          type: isDineIn ? "dine-in" : type,
          deliveryPlatform: type === "delivery" ? details.deliveryPlatform : "direct",
          platformOrderId: type === "delivery" ? details.platformOrderId.trim() : "",
          tableId: isDineIn ? tableId : null,
          status: "open",
          customerName: details.name.trim(),
          phone: details.phone.trim(),
          address: details.address.trim(),
          waiter: "",
          createdAt: new Date().toISOString(),
          lines: pendingLines,
        }
      : null);

  const freeTables = state.tables.filter(t => t.id === tableId || !activeOrderForTable(state.orders, t.id));
  const draftCount = displayOrder?.lines.filter(l => l.status === "draft").length ?? 0;
  const total = (displayOrder?.lines ?? []).filter(l => l.status !== "cancelled").reduce((t, l) => t + l.qty * l.unitPrice, 0);
  const itemCount = (displayOrder?.lines ?? []).filter(l => l.status !== "cancelled").length;

  const liveCustomerName = details.name.trim() || order?.customerName || "";
  const liveCustomerPhone = details.phone.trim() || order?.phone || "";

  const chipLabel = (o: Order) => {
    const base =
      o.type === "takeaway"
        ? `Takeaway #${o.no}`
        : (() => {
            const p = o.deliveryPlatform;
            const tag = p && p !== "direct" ? platformLabel(p) : "Delivery";
            return o.platformOrderId ? `${tag} #${o.platformOrderId}` : `${tag} #${o.no}`;
          })();
    return o.customerName ? `${base} · ${o.customerName}` : base;
  };

  return (
    <>
      <TopBarSlot>
        <Pill tone="occupied">
          {label}
          {liveCustomerName ? ` · ${liveCustomerName}` : ""}
          {order ? ` · Order #${order.no}` : ""}
        </Pill>
        {isDineIn ? (
          <>
            <Button variant="secondary" size="sm" icon="arrow_back" onClick={() => navigate("/tables")}>
              Tables
            </Button>
            {table && (
              <Button variant="secondary" size="sm" icon="history" onClick={() => navigate(`/orders/history?table=${table.id}`)}>
                History
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setDest(tableId ?? freeTables[0]?.id ?? "");
                setSwitchOpen(true);
              }}
            >
              {table ? "Switch table" : "Select table"}
            </Button>
          </>
        ) : (
          order && (
            <Button variant="secondary" size="sm" icon="add" onClick={() => startNewOrder()}>
              New order
            </Button>
          )
        )}
      </TopBarSlot>

      <div className="grid grid-cols-1 items-start gap-gutter-xl pb-20 lg:grid-cols-[1fr_380px] lg:pb-0">
        <section className="flex min-w-0 flex-col gap-gutter-lg">
          {/* Active Takeaway / Delivery orders quick-switch strip */}
          {!isDineIn && activeCounterOrders.length > 0 && (
            <div className="flex flex-wrap items-center gap-gutter-xs rounded-card border-[1.5px] border-outline-variant bg-surface-low p-gutter-sm">
              <span className="px-gutter-sm font-label text-label-sm text-on-surface-variant">Active:</span>
              {activeCounterOrders.map(o => {
                const active = o.id === order?.id;
                const count = o.lines.filter(l => l.status !== "cancelled").length;
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => openOrder(o)}
                    className={`inline-flex min-h-9 items-center gap-gutter-xs rounded-control border-[1.5px] px-gutter-md font-label text-label-sm transition-colors ${
                      active
                        ? "border-primary bg-primary text-on-primary"
                        : "border-outline-variant bg-surface-lowest text-on-surface hover:border-primary"
                    }`}
                  >
                    <Icon name={o.type === "delivery" ? "moped" : "takeout_dining"} size={16} />
                    <span>{chipLabel(o)}</span>
                    <span className={active ? "opacity-80" : "text-on-surface-variant"}>
                      · {o.status === "billed" ? "Billed" : `${count} items`}
                    </span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => startNewOrder()}
                className="inline-flex min-h-9 items-center gap-1 rounded-control border-[1.5px] border-dashed border-outline-variant px-gutter-md font-label text-label-sm text-primary hover:border-primary"
              >
                <Icon name="add" size={16} />
                New
              </button>
            </div>
          )}

          {/* Order type (Takeaway / Delivery only — Dine-in starts from Tables) + Menu search */}
          <div className="flex flex-col items-stretch justify-between gap-gutter-md sm:flex-row sm:items-center">
            {isDineIn ? (
              <div className="flex items-center gap-gutter-sm rounded-control border-[1.5px] border-outline-variant bg-surface-low px-gutter-md py-2">
                <Icon name="table_restaurant" size={18} className="text-primary" />
                <span className="font-label text-label-md text-on-surface">
                  Dine-in order{table ? ` · ${table.name}` : ""}
                </span>
              </div>
            ) : (
              <div role="group" aria-label="Order type" className="grid grid-cols-2 gap-gutter-sm">
                {COUNTER_TYPES.map(t => {
                  const selected = type === t.value;
                  return (
                    <button
                      key={t.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => changeType(t.value)}
                      className={`flex min-h-12 items-center gap-gutter-sm rounded-control border-[1.5px] px-gutter-md py-2 text-left transition-colors ${
                        selected
                          ? "border-primary bg-primary text-on-primary"
                          : "border-outline-variant bg-surface-lowest text-on-surface hover:border-primary"
                      }`}
                    >
                      <Icon name={t.icon} size={20} />
                      <div className="leading-tight">
                        <p className="font-label text-label-md">{t.label}</p>
                        <p className={`text-[11px] ${selected ? "text-on-primary/80" : "text-on-surface-variant"}`}>
                          {t.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
            <SearchInput value={q} onChange={setQ} placeholder="Search dishes (e.g. Paneer, Naan, Chai)..." />
          </div>

          {/* Takeaway details (customer name OR phone required) */}
          {!isDineIn && type === "takeaway" && (
            <Panel className={`flex flex-col gap-gutter-sm p-gutter-lg ${detailsErr ? "!border-error" : ""}`}>
              <div ref={detailsPanelRef} className="flex flex-col gap-gutter-sm">
                <p className="font-label text-label-md text-on-surface">
                  Customer details <span className="text-error">*</span>{" "}
                  <span className="font-normal text-on-surface-variant">(enter name or phone number)</span>
                </p>
                <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
                  <InputField
                    label="Customer name *"
                    placeholder="For counter pickup call-out"
                    value={details.name}
                    onChange={e => { setDetails(d => ({ ...d, name: e.target.value })); setDetailsErr(""); }}
                    onBlur={() => persistDetails()}
                  />
                  <InputField
                    label="Phone number *"
                    type="tel"
                    inputMode="numeric"
                    placeholder="98450 12345"
                    value={details.phone}
                    onChange={e => { setDetails(d => ({ ...d, phone: e.target.value })); setDetailsErr(""); }}
                    onBlur={() => persistDetails()}
                  />
                </div>
                {detailsErr && <p role="alert" className="font-label text-label-sm text-error">{detailsErr}</p>}
              </div>
            </Panel>
          )}

          {/* Delivery details (Zomato / Swiggy / Direct / Other) */}
          {!isDineIn && type === "delivery" && (
            <Panel className={`flex flex-col gap-gutter-md p-gutter-lg ${detailsErr ? "!border-error" : ""}`}>
              <div ref={detailsPanelRef} className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Delivery platform</span>
                <div role="group" aria-label="Delivery platform" className="grid grid-cols-2 gap-gutter-sm sm:grid-cols-4">
                  {PLATFORMS.map(p => {
                    const active = details.deliveryPlatform === p.value;
                    return (
                      <button
                        key={p.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setPlatform(p.value)}
                        className={`flex min-h-11 items-center justify-center gap-gutter-sm rounded-control border-[1.5px] px-gutter-md font-label text-label-md transition-colors ${
                          active
                            ? "border-primary bg-secondary-container/50 text-primary"
                            : "border-outline-variant bg-surface-lowest text-on-surface hover:border-primary"
                        }`}
                      >
                        <span className={`h-2.5 w-2.5 rounded-full ${p.dot}`} aria-hidden="true" />
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
                <InputField
                  label={isAggregator ? `${platformLabel(details.deliveryPlatform)} Order ID *` : "Order Ref ID (optional)"}
                  placeholder={details.deliveryPlatform === "zomato" ? "e.g. ZOM-4821" : details.deliveryPlatform === "swiggy" ? "e.g. SWG-9012" : "Order reference"}
                  value={details.platformOrderId}
                  onChange={e => { setDetails(d => ({ ...d, platformOrderId: e.target.value })); setDetailsErr(""); }}
                  onBlur={() => persistDetails()}
                />
                <InputField
                  label={isAggregator ? "Customer name (optional)" : "Customer name *"}
                  placeholder="e.g. Priya Nair"
                  value={details.name}
                  onChange={e => setDetails(d => ({ ...d, name: e.target.value }))}
                  onBlur={() => persistDetails()}
                />
                <InputField
                  label={isAggregator ? "Phone number (optional)" : "Phone number *"}
                  type="tel"
                  inputMode="numeric"
                  placeholder="98450 12345"
                  value={details.phone}
                  onChange={e => setDetails(d => ({ ...d, phone: e.target.value }))}
                  onBlur={() => persistDetails()}
                />
                <InputField
                  label={isAggregator ? "Delivery address (optional)" : "Delivery address *"}
                  placeholder="12th Main, Indiranagar"
                  value={details.address}
                  onChange={e => setDetails(d => ({ ...d, address: e.target.value }))}
                  onBlur={() => persistDetails()}
                />
              </div>
              {detailsErr && <p role="alert" className="font-label text-label-sm text-error">{detailsErr}</p>}
              </div>
            </Panel>
          )}

          <FilterTabs
            label="Menu categories"
            value={cat}
            onChange={setCat}
            tabs={[{ value: "all", label: "All" }, ...state.categories.map(c => ({ value: c.id, label: c.name }))]}
          />

          {items.length === 0 ? (
            <p className="rounded-card border-[1.5px] border-dashed border-outline-variant p-section text-center font-body text-body-md text-on-surface-variant">
              No dishes match your search.
            </p>
          ) : (
            <div className="grid grid-cols-1 items-stretch gap-gutter-md sm:grid-cols-2 xl:grid-cols-3">
              {items.map(m => (
                <article
                  key={m.id}
                  className={`flex h-full flex-col justify-between gap-gutter-md rounded-card border-[1.5px] border-outline-variant bg-surface-lowest p-gutter-lg transition-colors duration-100 ${
                    m.available ? "hover:border-primary" : "opacity-60"
                  }`}
                >
                  <div className="flex flex-col gap-gutter-xs">
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <h2 className="font-title text-title-md text-on-surface">{m.name}</h2>
                      <DietMark veg={m.veg} />
                    </div>
                    <p className="font-body text-body-md text-on-surface-variant">{m.desc}</p>
                  </div>
                  <div className="flex items-center justify-between gap-gutter-sm border-t border-outline-variant/50 pt-gutter-sm">
                    <span className="font-mono text-mono-md tabular-nums text-on-surface">{rupees(m.price)}</span>
                    {m.available ? (
                      <Button icon="add" aria-label={`Add ${m.name}`} onClick={() => add(m.id)}>
                        Add
                      </Button>
                    ) : (
                      <Pill>Out of stock</Pill>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <Panel as="aside" className="sticky top-20 hidden p-gutter-lg lg:block">
          <CartPanel
            order={displayOrder}
            title={label}
            customerName={liveCustomerName}
            customerPhone={liveCustomerPhone}
            onSend={send}
            onBill={bill}
            onCancelled={() => startNewOrder()}
            onLocalInc={addLocalLine}
            onLocalQty={changeLocalQty}
            onLocalNote={setLocalNote}
            sending={sending}
          />
        </Panel>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-gutter-md border-t-[1.5px] border-outline-variant bg-surface-lowest px-gutter-lg py-gutter-md lg:hidden print:hidden">
        <div>
          <p className="font-label text-label-sm text-on-surface-variant">
            {label} · {itemCount} {itemCount === 1 ? "item" : "items"}
          </p>
          <p className="font-mono text-mono-lg tabular-nums text-on-surface">{rupees(total)}</p>
        </div>
        <div className="flex gap-gutter-sm">
          <Button variant="secondary" onClick={() => setCartOpen(true)}>
            View cart
          </Button>
          <Button size="lg" loading={sending} disabled={!draftCount} onClick={send}>
            {sending ? "Sending…" : "Send to kitchen"}
          </Button>
        </div>
      </div>
      <Sheet open={cartOpen} title="Your order" onClose={() => setCartOpen(false)}>
        <CartPanel
          order={displayOrder}
          title={label}
          customerName={liveCustomerName}
          customerPhone={liveCustomerPhone}
          onSend={send}
          onBill={bill}
          onCancelled={() => { setCartOpen(false); startNewOrder(); }}
          onLocalInc={addLocalLine}
          onLocalQty={changeLocalQty}
          onLocalNote={setLocalNote}
          sending={sending}
        />
      </Sheet>

      <Modal
        open={switchOpen}
        title={table ? "Switch table" : "Select table"}
        onClose={() => setSwitchOpen(false)}
        confirmLabel="Confirm"
        confirmDisabled={!dest}
        onConfirm={confirmSwitch}
      >
        <SelectField label="Free table" value={dest} onChange={e => setDest(e.target.value)}>
          {freeTables.map(t => (
            <option key={t.id} value={t.id}>
              {t.name} ({t.capacity} Seats · {t.zone})
            </option>
          ))}
        </SelectField>
      </Modal>
    </>
  );
}
