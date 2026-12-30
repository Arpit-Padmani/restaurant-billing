import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { api, type Table } from "../../api/client";
import { mapOrder } from "../../api/mappers";
import { useAuth } from "../../context/AuthContext";
import { invoiceForOrder, useAppData } from "../../data/AppData";
import type { Order } from "../../data/types";
import { fmtDateTime, rupees, rupeesShort } from "../../lib/format";
import { downloadInvoicePdf } from "../../lib/invoicePdf";
import { Button, IconButton } from "../ui/Button";
import { FilterTabs } from "../ui/FilterTabs";
import { Icon } from "../ui/Icon";
import { Pill } from "../ui/Pill";
import { SearchInput } from "../ui/SearchInput";
import { Spinner } from "../ui/Spinner";
import { StatusBadge } from "../ui/StatusBadge";
import {
  OrderDetailModal,
  orderAmount,
  orderStatusLabel,
  orderStatusTone,
} from "../orders/OrderDetailModal";

type StatusTab = "all" | Order["status"];
type Props = { table: Table | null; onClose: () => void };

export function TableHistoryModal({ table, onClose }: Props) {
  const { state } = useAppData();
  const { user } = useAuth();
  const canBill = user?.role === "admin" || user?.role === "cashier";

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<StatusTab>("all");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Order | null>(null);

  useEffect(() => {
    if (!table) return;
    let active = true;
    setLoading(true);
    setError("");
    setTab("all");
    setQ("");
    api
      .get("/orders", { params: { table_id: table.id, limit: 500 } })
      .then(res => {
        if (active) setOrders((res.data as Record<string, any>[]).map(mapOrder));
      })
      .catch(() => {
        if (active) setError("Could not load table order history.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [table?.id]);

  useEffect(() => {
    if (!table || selected) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [table, selected, onClose]);

  const stats = useMemo(() => {
    const valid = orders.filter(o => o.status !== "cancelled");
    const revenue = valid.reduce((t, o) => t + orderAmount(o, state.invoices), 0);
    const paidCount = orders.filter(o => o.status === "paid").length;
    const activeCount = orders.filter(o => o.status === "open" || o.status === "billed").length;
    return {
      total: orders.length,
      revenue,
      avg: valid.length ? Math.round(revenue / valid.length) : 0,
      paidCount,
      activeCount,
    };
  }, [orders, state.invoices]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return orders
      .filter(o => tab === "all" || o.status === tab)
      .filter(o => {
        if (!term) return true;
        return (
          String(o.no).includes(term) ||
          o.customerName.toLowerCase().includes(term) ||
          o.phone.includes(term) ||
          o.waiter.toLowerCase().includes(term) ||
          o.lines.some(l => l.name.toLowerCase().includes(term))
        );
      });
  }, [orders, tab, q]);

  if (!table) return null;

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-on-background/40 p-gutter-lg print:hidden"
        onMouseDown={e => e.target === e.currentTarget && onClose()}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Order history for ${table.name}`}
          className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-card border-[1.5px] border-outline-variant bg-surface-lowest text-on-surface"
        >
          {/* Header */}
          <header className="flex flex-wrap items-center justify-between gap-gutter-md border-b-[1.5px] border-outline-variant bg-surface-low px-gutter-lg py-gutter-md">
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <Icon name="history" size={22} className="text-primary" />
                <h2 className="font-headline text-headline-md">{table.name} · Order History</h2>
                <StatusBadge status={table.status} />
              </div>
              <p className="font-body text-label-md text-on-surface-variant">
                {table.capacity} Seats{table.zone ? ` · ${table.zone}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-gutter-sm">
              <Link to={`/orders/history?table=${table.id}`} onClick={onClose}>
                <Button variant="secondary" size="sm" iconRight="arrow_forward">
                  Full page
                </Button>
              </Link>
              <IconButton icon="close" label="Close" onClick={onClose} />
            </div>
          </header>

          {/* Body */}
          <div className="flex flex-1 flex-col gap-gutter-lg overflow-y-auto p-gutter-lg">
            {/* Table KPI Strip */}
            <div className="grid grid-cols-2 gap-gutter-sm sm:grid-cols-4">
              <div className="rounded-control border border-outline-variant bg-surface-low p-gutter-md">
                <p className="font-label text-label-sm text-on-surface-variant">Total Orders</p>
                <p className="font-mono text-headline-md font-bold tabular-nums">{stats.total}</p>
              </div>
              <div className="rounded-control border border-outline-variant bg-surface-low p-gutter-md">
                <p className="font-label text-label-sm text-on-surface-variant">Total Value</p>
                <p className="font-mono text-headline-md font-bold tabular-nums">{rupeesShort(stats.revenue)}</p>
              </div>
              <div className="rounded-control border border-outline-variant bg-surface-low p-gutter-md">
                <p className="font-label text-label-sm text-on-surface-variant">Avg Order</p>
                <p className="font-mono text-headline-md font-bold tabular-nums">{rupeesShort(stats.avg)}</p>
              </div>
              <div className="rounded-control border border-outline-variant bg-surface-low p-gutter-md">
                <p className="font-label text-label-sm text-on-surface-variant">Paid / Active</p>
                <p className="font-mono text-headline-md font-bold tabular-nums">
                  {stats.paidCount} / {stats.activeCount}
                </p>
              </div>
            </div>

            {/* Filters */}
            <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-center sm:justify-between">
              <FilterTabs
                label="Table order status"
                value={tab}
                onChange={setTab}
                tabs={[
                  { value: "all", label: "All", count: orders.length },
                  { value: "open", label: "Open", count: orders.filter(o => o.status === "open").length },
                  { value: "billed", label: "Billed", count: orders.filter(o => o.status === "billed").length },
                  { value: "paid", label: "Paid", count: orders.filter(o => o.status === "paid").length },
                  { value: "cancelled", label: "Cancelled", count: orders.filter(o => o.status === "cancelled").length },
                ]}
              />
              <SearchInput value={q} onChange={setQ} placeholder="Order #, guest, item..." />
            </div>

            {/* List */}
            {loading ? (
              <div className="flex flex-col items-center justify-center gap-gutter-sm py-section text-on-surface-variant">
                <Spinner size={24} className="text-primary" />
                <p className="font-body text-body-md">Loading history for {table.name}…</p>
              </div>
            ) : error ? (
              <p role="alert" className="rounded-control border border-error bg-error-container p-gutter-md text-on-error-container">
                {error}
              </p>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center gap-gutter-sm rounded-control border-[1.5px] border-dashed border-outline-variant p-section text-center">
                <Icon name="history" size={36} className="text-on-surface-variant" />
                <p className="font-headline text-title-md">No orders found for {table.name}</p>
                <p className="font-body text-body-md text-on-surface-variant">
                  Orders placed on this table will appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-outline-variant/60 overflow-hidden rounded-control border-[1.5px] border-outline-variant">
                {filtered.map(o => {
                  const inv = invoiceForOrder(state.invoices, o.id);
                  const liveLines = o.lines.filter(l => l.status !== "cancelled");
                  const qtySum = liveLines.reduce((t, l) => t + l.qty, 0);
                  const summary =
                    liveLines.slice(0, 3).map(l => `${l.qty}× ${l.name}`).join(", ") +
                    (liveLines.length > 3 ? ` +${liveLines.length - 3} more` : "");
                  return (
                    <div
                      key={o.id}
                      onClick={() => setSelected(o)}
                      className="flex cursor-pointer flex-col gap-gutter-sm bg-surface-lowest p-gutter-md transition-colors hover:bg-surface-low sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-gutter-xs">
                          <span className="font-mono text-mono-md font-bold">#{o.no}</span>
                          <Pill tone={orderStatusTone(o.status)}>{orderStatusLabel(o.status)}</Pill>
                          {inv && <span className="font-mono text-mono-sm text-on-surface-variant">{inv.no}</span>}
                          <span className="font-label text-label-sm text-on-surface-variant">
                            {fmtDateTime(o.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1 truncate font-body text-body-md text-on-surface">
                          {summary || "No items"}
                        </p>
                        <p className="font-label text-label-sm text-on-surface-variant">
                          {qtySum} {qtySum === 1 ? "item" : "items"}
                          {o.customerName ? ` · ${o.customerName}` : ""}
                          {o.waiter ? ` · ${o.waiter}` : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center justify-between gap-gutter-md sm:justify-end">
                        <span className="font-mono text-mono-lg font-semibold tabular-nums">
                          {rupees(orderAmount(o, state.invoices))}
                        </span>
                        <div className="flex items-center gap-gutter-xs" onClick={e => e.stopPropagation()}>
                          {canBill && inv && (
                            <Button
                              size="sm"
                              variant="secondary"
                              icon="download"
                              onClick={() => downloadInvoicePdf(inv, state.settings)}
                            >
                              PDF
                            </Button>
                          )}
                          <Button size="sm" variant="secondary" onClick={() => setSelected(o)}>
                            Details
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <OrderDetailModal order={selected} onClose={() => setSelected(null)} />
    </>,
    document.body,
  );
}
