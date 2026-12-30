import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import { mapOrder } from "../api/mappers";
import { useAuth } from "../context/AuthContext";
import { invoiceForOrder, errorText, useAppData } from "../data/AppData";
import type { DeliveryPlatform, Order, OrderType } from "../data/types";
import { dayKey, fmtDateTime, rupees, rupeesShort } from "../lib/format";
import { downloadInvoicePdf } from "../lib/invoicePdf";
import { Button } from "../components/ui/Button";
import { DataTable, type Column } from "../components/ui/DataTable";
import { FilterTabs } from "../components/ui/FilterTabs";
import { Icon } from "../components/ui/Icon";
import { Panel } from "../components/ui/Panel";
import { Pill } from "../components/ui/Pill";
import { SearchInput } from "../components/ui/SearchInput";
import { Spinner } from "../components/ui/Spinner";
import { useToast } from "../components/ui/Toast";
import { TopBarSlot } from "../components/layout/TopBar";
import {
  OrderDetailModal,
  orderAmount,
  orderSourceLabel,
  orderStatusLabel,
  orderStatusTone,
  platformDisplay,
} from "../components/orders/OrderDetailModal";

type StatusTab = "all" | Order["status"];
type DatePreset = "today" | "yesterday" | "7d" | "30d" | "all";
type SortBy = "newest" | "oldest" | "highest" | "lowest";

const offsetDay = (days: number) => dayKey(new Date(Date.now() + days * 86400000));

const PRESETS: { id: DatePreset; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "7d", label: "Last 7 days" },
  { id: "30d", label: "Last 30 days" },
  { id: "all", label: "All time" },
];

const csvCell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export function OrderHistory() {
  const { state, reload } = useAppData();
  const { user } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const canBill = user?.role === "admin" || user?.role === "cashier";

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [q, setQ] = useState("");
  const [statusTab, setStatusTab] = useState<StatusTab>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | OrderType>("all");
  const [tableFilter, setTableFilter] = useState<string>(params.get("table") ?? "all");
  const [platformFilter, setPlatformFilter] = useState<"all" | DeliveryPlatform>("all");
  const [sortBy, setSortBy] = useState<SortBy>("newest");
  const [preset, setPreset] = useState<DatePreset>(params.get("table") ? "all" : "7d");
  const [from, setFrom] = useState<string>(params.get("table") ? "" : offsetDay(-6));
  const [to, setTo] = useState<string>(params.get("table") ? "" : offsetDay(0));
  const [selected, setSelected] = useState<Order | null>(null);

  useEffect(() => {
    const t = params.get("table");
    if (t) {
      setTableFilter(t);
      setTypeFilter("dine-in");
      setPreset("all");
      setFrom("");
      setTo("");
    }
  }, [params]);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/orders", {
        params: {
          limit: 1000,
          ...(from && { from }),
          ...(to && { to }),
          ...(tableFilter !== "all" && { table_id: tableFilter }),
        },
      });
      setOrders((res.data as Record<string, any>[]).map(mapOrder));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }, [from, to, tableFilter]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  const applyPreset = (p: DatePreset) => {
    setPreset(p);
    if (p === "today") {
      setFrom(offsetDay(0));
      setTo(offsetDay(0));
    } else if (p === "yesterday") {
      setFrom(offsetDay(-1));
      setTo(offsetDay(-1));
    } else if (p === "7d") {
      setFrom(offsetDay(-6));
      setTo(offsetDay(0));
    } else if (p === "30d") {
      setFrom(offsetDay(-29));
      setTo(offsetDay(0));
    } else {
      setFrom("");
      setTo("");
    }
  };

  const clearFilters = () => {
    setQ("");
    setStatusTab("all");
    setTypeFilter("all");
    setTableFilter("all");
    setPlatformFilter("all");
    setSortBy("newest");
    applyPreset("all");
    if (params.has("table")) setParams({}, { replace: true });
  };

  // Search + type + table + platform (before status tabs so tab counts stay accurate)
  const scoped = useMemo(() => {
    const term = q.trim().toLowerCase();
    return orders
      .filter(o => typeFilter === "all" || o.type === typeFilter)
      .filter(o => tableFilter === "all" || o.tableId === tableFilter)
      .filter(o => platformFilter === "all" || (o.type === "delivery" && (o.deliveryPlatform ?? "direct") === platformFilter))
      .filter(o => {
        if (!term) return true;
        const src = orderSourceLabel(o, state.tables).toLowerCase();
        const inv = invoiceForOrder(state.invoices, o.id);
        return (
          String(o.no).includes(term) ||
          src.includes(term) ||
          (o.platformOrderId ?? "").toLowerCase().includes(term) ||
          o.customerName.toLowerCase().includes(term) ||
          o.phone.includes(term) ||
          o.waiter.toLowerCase().includes(term) ||
          (inv?.no ?? "").toLowerCase().includes(term) ||
          o.lines.some(l => l.name.toLowerCase().includes(term))
        );
      });
  }, [orders, typeFilter, tableFilter, platformFilter, q, state.tables, state.invoices]);

  const rows = useMemo(() => {
    const list = scoped.filter(o => statusTab === "all" || o.status === statusTab);
    return [...list].sort((a, b) => {
      if (sortBy === "oldest") return a.createdAt.localeCompare(b.createdAt);
      if (sortBy === "highest") return orderAmount(b, state.invoices) - orderAmount(a, state.invoices);
      if (sortBy === "lowest") return orderAmount(a, state.invoices) - orderAmount(b, state.invoices);
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [scoped, statusTab, sortBy, state.invoices]);

  const stats = useMemo(() => {
    const valid = rows.filter(o => o.status !== "cancelled");
    const revenue = valid.reduce((t, o) => t + orderAmount(o, state.invoices), 0);
    return {
      total: rows.length,
      paid: rows.filter(o => o.status === "paid").length,
      cancelled: rows.filter(o => o.status === "cancelled").length,
      revenue,
      avg: valid.length ? Math.round(revenue / valid.length) : 0,
      dineIn: rows.filter(o => o.type === "dine-in").length,
      takeaway: rows.filter(o => o.type === "takeaway").length,
      delivery: rows.filter(o => o.type === "delivery").length,
    };
  }, [rows, state.invoices]);

  const hasFilters =
    q.trim() !== "" ||
    statusTab !== "all" ||
    typeFilter !== "all" ||
    tableFilter !== "all" ||
    platformFilter !== "all" ||
    preset !== "all";

  const exportCsv = () => {
    if (!rows.length) return toast("No orders to export.", "error");
    const headers = [
      "Order No",
      "Date & Time",
      "Type",
      "Table / Source",
      "Platform Order ID",
      "Customer",
      "Phone",
      "Staff",
      "Items",
      "Amount (INR)",
      "Status",
      "Invoice No",
      "Payment Status",
    ];
    const lines = rows.map(o => {
      const inv = invoiceForOrder(state.invoices, o.id);
      const itemText = o.lines
        .filter(l => l.status !== "cancelled")
        .map(l => `${l.qty}x ${l.name}`)
        .join("; ");
      return [
        `#${o.no}`,
        fmtDateTime(o.createdAt),
        o.type,
        orderSourceLabel(o, state.tables),
        o.platformOrderId || "",
        o.customerName || "Walk-in",
        o.phone || "",
        o.waiter || "",
        itemText,
        (orderAmount(o, state.invoices) / 100).toFixed(2),
        o.status,
        inv?.no ?? "",
        inv?.status ?? "",
      ]
        .map(csvCell)
        .join(",");
    });
    const blob = new Blob([[headers.map(csvCell).join(","), ...lines].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `order-history-${dayKey(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast(`Exported ${rows.length} orders to CSV`);
  };

  const refresh = async () => {
    await Promise.all([fetchOrders(), reload(["invoices", "tables"])]);
    toast("Order history refreshed");
  };

  const selectedTableName = tableFilter !== "all" ? state.tables.find(t => t.id === tableFilter)?.name : null;

  const cols: Column<Order>[] = [
    {
      header: "Order",
      cell: o => (
        <div className="flex flex-col">
          <span className="font-mono text-mono-md font-bold">#{o.no}</span>
          {o.platformOrderId && (
            <span className="font-mono text-label-sm text-on-surface-variant">#{o.platformOrderId}</span>
          )}
        </div>
      ),
    },
    {
      header: "Date & Time",
      cell: o => <span className="whitespace-nowrap font-body text-body-md text-on-surface-variant">{fmtDateTime(o.createdAt)}</span>,
    },
    {
      header: "Type / Source",
      cell: o => (
        <div className="flex items-center gap-gutter-xs">
          <Icon
            name={o.type === "dine-in" ? "table_restaurant" : o.type === "delivery" ? "moped" : "takeout_dining"}
            size={17}
            className="text-on-surface-variant"
          />
          <div>
            <p className="font-label text-label-md">{orderSourceLabel(o, state.tables)}</p>
            {o.type === "delivery" && (
              <p className="font-label text-label-sm text-on-surface-variant">{platformDisplay(o.deliveryPlatform)}</p>
            )}
          </div>
        </div>
      ),
    },
    {
      header: "Customer",
      cell: o => (
        <div>
          <p className="font-title text-title-md">{o.customerName || "Walk-in"}</p>
          <p className="font-label text-label-sm text-on-surface-variant">{o.phone || o.waiter || "—"}</p>
        </div>
      ),
    },
    {
      header: "Items",
      cell: o => {
        const live = o.lines.filter(l => l.status !== "cancelled");
        const count = live.reduce((t, l) => t + l.qty, 0);
        const preview = live.slice(0, 2).map(l => `${l.qty}× ${l.name}`).join(", ");
        return (
          <div className="max-w-[240px]">
            <p className="truncate font-body text-body-md">{preview || "No items"}</p>
            <p className="font-label text-label-sm text-on-surface-variant">
              {count} {count === 1 ? "item" : "items"}
              {live.length > 2 ? ` · +${live.length - 2} more` : ""}
            </p>
          </div>
        );
      },
    },
    {
      header: "Amount",
      align: "right",
      cell: o => {
        const inv = invoiceForOrder(state.invoices, o.id);
        return (
          <div className="text-right">
            <p className="font-mono text-mono-md font-semibold tabular-nums">{rupees(orderAmount(o, state.invoices))}</p>
            {inv && <p className="font-mono text-label-sm text-on-surface-variant">{inv.no}</p>}
          </div>
        );
      },
    },
    {
      header: "Status",
      cell: o => <Pill tone={orderStatusTone(o.status)}>{orderStatusLabel(o.status)}</Pill>,
    },
    {
      header: "Actions",
      align: "right",
      cell: o => {
        const inv = invoiceForOrder(state.invoices, o.id);
        return (
          <div className="flex flex-wrap justify-end gap-gutter-xs" onClick={e => e.stopPropagation()}>
            <Button size="sm" variant="secondary" onClick={() => setSelected(o)}>
              Details
            </Button>
            {o.status === "open" && (
              <Link to={o.tableId ? `/pos?table=${o.tableId}` : `/pos?order=${o.id}`}>
                <Button size="sm" variant="secondary" icon="edit">Open</Button>
              </Link>
            )}
            {canBill && inv && (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  icon="download"
                  onClick={() => downloadInvoicePdf(inv, state.settings)}
                >
                  PDF
                </Button>
                <Link to={`/receipt/${inv.id}`}>
                  <Button size="sm" variant="secondary">Receipt</Button>
                </Link>
              </>
            )}
          </div>
        );
      },
    },
  ];

  const selectCls =
    "min-h-11 rounded-control border-[1.5px] border-outline-variant bg-surface-lowest px-gutter-md font-body text-body-md text-on-surface outline-none focus:border-primary";

  return (
    <>
      <TopBarSlot>
        {selectedTableName && (
          <Pill tone="billed">
            Table {selectedTableName}
          </Pill>
        )}
        <Button variant="secondary" size="sm" icon="refresh" loading={loading} onClick={refresh}>
          Refresh
        </Button>
        <Button variant="secondary" size="sm" icon="download" onClick={exportCsv}>
          Export CSV
        </Button>
      </TopBarSlot>

      <div className="flex flex-col gap-gutter-lg">
        {/* KPI summary */}
        <div className="grid grid-cols-2 gap-gutter-md lg:grid-cols-4">
          <Panel className="p-gutter-lg">
            <p className="font-label text-label-md text-on-surface-variant">Orders Shown</p>
            <p className="font-mono text-headline-lg font-bold tabular-nums">{stats.total}</p>
            <p className="font-label text-label-sm text-on-surface-variant">
              {stats.paid} paid · {stats.cancelled} cancelled
            </p>
          </Panel>
          <Panel className="p-gutter-lg">
            <p className="font-label text-label-md text-on-surface-variant">Total Value</p>
            <p className="font-mono text-headline-lg font-bold tabular-nums">{rupeesShort(stats.revenue)}</p>
            <p className="font-label text-label-sm text-on-surface-variant">Excludes cancelled orders</p>
          </Panel>
          <Panel className="p-gutter-lg">
            <p className="font-label text-label-md text-on-surface-variant">Avg Order Value</p>
            <p className="font-mono text-headline-lg font-bold tabular-nums">{rupeesShort(stats.avg)}</p>
            <p className="font-label text-label-sm text-on-surface-variant">Per non-cancelled order</p>
          </Panel>
          <Panel className="p-gutter-lg">
            <p className="font-label text-label-md text-on-surface-variant">Order Split</p>
            <p className="font-mono text-title-lg font-bold tabular-nums">
              {stats.dineIn} / {stats.takeaway} / {stats.delivery}
            </p>
            <p className="font-label text-label-sm text-on-surface-variant">Dine-in · Takeaway · Delivery</p>
          </Panel>
        </div>

        {/* Filters panel */}
        <Panel className="flex flex-col gap-gutter-md p-gutter-lg">
          {/* Date presets */}
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="Date presets">
              {PRESETS.map(p => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={preset === p.id}
                  onClick={() => applyPreset(p.id)}
                  className={`min-h-9 rounded-control border-[1.5px] px-gutter-md font-label text-label-sm transition-colors ${
                    preset === p.id
                      ? "border-primary bg-primary text-on-primary"
                      : "border-outline-variant bg-surface-lowest text-on-surface hover:border-primary"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-gutter-xs">
              <input
                type="date"
                aria-label="From date"
                value={from}
                onChange={e => {
                  setFrom(e.target.value);
                  setPreset("all");
                }}
                className={selectCls}
              />
              <span className="font-label text-label-sm text-on-surface-variant">to</span>
              <input
                type="date"
                aria-label="To date"
                value={to}
                onChange={e => {
                  setTo(e.target.value);
                  setPreset("all");
                }}
                className={selectCls}
              />
            </div>
          </div>

          {/* Search + dropdowns */}
          <div className="grid grid-cols-1 gap-gutter-sm md:grid-cols-2 xl:grid-cols-[1fr_150px_150px_150px_165px]">
            <SearchInput
              value={q}
              onChange={setQ}
              placeholder="Search order #, table, Zomato/Swiggy ID, customer, item..."
            />
            <select
              aria-label="Filter by order type"
              value={typeFilter}
              onChange={e => {
                const v = e.target.value as "all" | OrderType;
                setTypeFilter(v);
                if (v !== "dine-in") setTableFilter("all");
                if (v !== "delivery") setPlatformFilter("all");
              }}
              className={selectCls}
            >
              <option value="all">All types</option>
              <option value="dine-in">Dine-in</option>
              <option value="takeaway">Takeaway</option>
              <option value="delivery">Delivery</option>
            </select>
            <select
              aria-label="Filter by table"
              value={tableFilter}
              onChange={e => {
                const v = e.target.value;
                setTableFilter(v);
                if (v !== "all") setTypeFilter("dine-in");
                setParams(v !== "all" ? { table: v } : {}, { replace: true });
              }}
              className={selectCls}
            >
              <option value="all">All tables</option>
              {state.tables.map(t => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.zone || "Floor"})
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by delivery platform"
              value={platformFilter}
              onChange={e => {
                const v = e.target.value as "all" | DeliveryPlatform;
                setPlatformFilter(v);
                if (v !== "all") setTypeFilter("delivery");
              }}
              className={selectCls}
            >
              <option value="all">All platforms</option>
              <option value="zomato">Zomato</option>
              <option value="swiggy">Swiggy</option>
              <option value="direct">Direct / Own</option>
              <option value="other">Other</option>
            </select>
            <select
              aria-label="Sort orders"
              value={sortBy}
              onChange={e => setSortBy(e.target.value as SortBy)}
              className={selectCls}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="highest">Highest amount</option>
              <option value="lowest">Lowest amount</option>
            </select>
          </div>
        </Panel>

        {/* Status tabs + Clear */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <FilterTabs
            label="Order status"
            value={statusTab}
            onChange={setStatusTab}
            tabs={[
              { value: "all", label: "All", count: scoped.length },
              { value: "open", label: "Open", count: scoped.filter(o => o.status === "open").length },
              { value: "billed", label: "Billed", count: scoped.filter(o => o.status === "billed").length },
              { value: "paid", label: "Paid", count: scoped.filter(o => o.status === "paid").length },
              { value: "cancelled", label: "Cancelled", count: scoped.filter(o => o.status === "cancelled").length },
            ]}
          />
          {hasFilters && (
            <Button variant="ghost" size="sm" icon="close" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>

        {/* Table */}
        {error ? (
          <p role="alert" className="rounded-card border-[1.5px] border-error bg-error-container p-gutter-lg text-on-error-container">
            {error}
          </p>
        ) : loading ? (
          <Panel className="flex flex-col items-center justify-center gap-gutter-sm p-section text-on-surface-variant">
            <Spinner size={24} className="text-primary" />
            <p className="font-body text-body-md">Loading order history…</p>
          </Panel>
        ) : (
          <DataTable
            columns={cols}
            rows={rows}
            rowKey={o => o.id}
            rowClassName={() => "hover:bg-surface-low transition-colors cursor-pointer"}
            onRowClick={setSelected}
            empty={{
              icon: "history",
              title: "No orders found",
              text: "Try expanding the date range or clearing filters.",
            }}
          />
        )}
      </div>

      <OrderDetailModal order={selected} onClose={() => setSelected(null)} onChanged={() => void fetchOrders()} />
    </>
  );
}
