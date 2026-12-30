import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api/client";
import { dayKey, fmtDateShort, rupees } from "../lib/format";
import { Button } from "../components/ui/Button";
import { Icon } from "../components/ui/Icon";
import { Panel } from "../components/ui/Panel";
import { Spinner } from "../components/ui/Spinner";
import { useToast } from "../components/ui/Toast";
import { TopBarSlot } from "../components/layout/TopBar";

type Summary = {
  from: string;
  to: string;
  sales: number;
  bill_count: number;
  average_bill: number;
  open_orders: number;
  payments: { cash: number; upi: number; card: number };
  top_items: { name: string; qty: number; amount: number }[];
  daily: { date: string; sales: number; bills: number }[];
};

type Preset = "today" | "7d" | "30d";
const offsetDay = (days: number) => dayKey(new Date(Date.now() + days * 86400000));

const PRESETS: { id: Preset; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "7d", label: "Last 7 days" },
  { id: "30d", label: "Last 30 days" },
];

export function Dashboard() {
  const toast = useToast();
  const [preset, setPreset] = useState<Preset>("7d");
  const [from, setFrom] = useState(() => offsetDay(-6));
  const [to, setTo] = useState(() => offsetDay(0));

  const { data, isLoading, isFetching, error, refetch } = useQuery<Summary>({
    queryKey: ["summary", from, to],
    queryFn: async () => (await api.get("/reports/summary", { params: { from, to } })).data,
    retry: false,
  });

  const applyPreset = (p: Preset) => {
    setPreset(p);
    if (p === "today") {
      setFrom(offsetDay(0));
      setTo(offsetDay(0));
    } else if (p === "7d") {
      setFrom(offsetDay(-6));
      setTo(offsetDay(0));
    } else {
      setFrom(offsetDay(-29));
      setTo(offsetDay(0));
    }
  };

  const exportCsv = async () => {
    try {
      const res = await api.get("/reports/export", {
        params: { from, to },
        responseType: "blob",
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `sales-${from}_${to}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast("Sales CSV downloaded");
    } catch {
      toast("Failed to export sales report.", "error");
    }
  };

  const sales = data?.sales ?? 0;
  const bills = data?.bill_count ?? 0;
  const avg = data?.average_bill ?? 0;
  const openOrders = data?.open_orders ?? 0;

  const chartData = (data?.daily ?? []).map(d => ({
    day: fmtDateShort(d.date),
    value: d.sales,
    bills: d.bills,
  }));

  const topItems = data?.top_items ?? [];
  const payCash = data?.payments.cash ?? 0;
  const payUpi = data?.payments.upi ?? 0;
  const payCard = data?.payments.card ?? 0;
  const payTotal = payCash + payUpi + payCard;
  const pct = (val: number) => (payTotal > 0 ? Math.round((val / payTotal) * 100) : 0);

  const stats = [
    { label: "Paid sales", value: rupees(sales), sub: `${from} to ${to}`, icon: "payments" },
    { label: "Bills closed", value: String(bills), sub: "Completed paid bills", icon: "receipt_long" },
    { label: "Average bill", value: rupees(avg), sub: "Per paid bill", icon: "analytics" },
    { label: "Active orders", value: String(openOrders), sub: "Open or awaiting payment", icon: "pending_actions" },
  ];

  const paymentRows = [
    { name: "Cash", value: payCash, percent: pct(payCash), color: "bg-status-free" },
    { name: "UPI", value: payUpi, percent: pct(payUpi), color: "bg-status-billed" },
    { name: "Card", value: payCard, percent: pct(payCard), color: "bg-tertiary" },
  ];

  const inputCls =
    "min-h-10 rounded-control border-[1.5px] border-outline-variant bg-surface-lowest px-gutter-md font-body text-body-md text-on-surface outline-none focus:border-primary";

  return (
    <>
      <TopBarSlot>
        <Button variant="secondary" size="sm" icon="refresh" loading={isFetching} onClick={() => void refetch()}>
          Refresh
        </Button>
        <Button variant="secondary" size="sm" icon="download" onClick={exportCsv}>
          Export CSV
        </Button>
      </TopBarSlot>

      <div className="flex flex-col gap-gutter-xl">
        {/* Date controls */}
        <Panel className="flex flex-wrap items-center justify-between gap-gutter-md p-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="Report date range">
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
            <input type="date" aria-label="From date" value={from} onChange={e => setFrom(e.target.value)} className={inputCls} />
            <span className="font-label text-label-sm text-on-surface-variant">to</span>
            <input type="date" aria-label="To date" value={to} onChange={e => setTo(e.target.value)} className={inputCls} />
          </div>
        </Panel>

        {isLoading ? (
          <Panel className="flex flex-col items-center justify-center gap-gutter-sm p-section text-on-surface-variant">
            <Spinner size={26} className="text-primary" />
            <p className="font-body text-body-md">Loading sales report…</p>
          </Panel>
        ) : error ? (
          <Panel className="border-error bg-error-container p-gutter-lg text-on-error-container">
            <p className="font-label text-label-md">Could not load sales summary. Please try again.</p>
          </Panel>
        ) : (
          <>
            {/* KPI cards */}
            <div className="grid gap-gutter-md sm:grid-cols-2 xl:grid-cols-4">
              {stats.map(s => (
                <Panel key={s.label} className="p-gutter-lg">
                  <div className="flex items-start justify-between gap-gutter-sm">
                    <div>
                      <p className="font-label text-label-md text-on-surface-variant">{s.label}</p>
                      <p className="mt-2 font-mono text-headline-lg font-bold tabular-nums">{s.value}</p>
                    </div>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-control bg-secondary-container text-primary">
                      <Icon name={s.icon} />
                    </span>
                  </div>
                  <p className="mt-3 font-label text-label-sm text-on-surface-variant">{s.sub}</p>
                </Panel>
              ))}
            </div>

            {/* Chart + Top Performers */}
            <div className="grid gap-gutter-lg xl:grid-cols-[1.5fr_1fr]">
              <Panel className="flex flex-col gap-gutter-md p-gutter-lg">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <div>
                    <p className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">Sales trend</p>
                    <h2 className="font-headline text-title-lg text-on-surface">Daily paid sales</h2>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-status-free-bg px-2.5 py-0.5 font-label text-label-sm text-on-status-free-bg">
                    {isFetching ? <Spinner size={12} /> : <span className="h-2 w-2 rounded-full bg-status-free" />}
                    Live data
                  </span>
                </div>
                {chartData.length === 0 ? (
                  <div className="flex h-64 flex-col items-center justify-center gap-gutter-xs rounded-control border border-dashed border-outline-variant text-on-surface-variant">
                    <Icon name="bar_chart" size={32} />
                    <p className="font-body text-body-md">No paid bills in this date range yet.</p>
                  </div>
                ) : (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} barSize={28}>
                        <CartesianGrid vertical={false} stroke="var(--outline-variant)" />
                        <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "var(--on-surface-variant)", fontSize: 12 }} />
                        <YAxis hide />
                        <Tooltip
                          cursor={{ fill: "var(--secondary-container)" }}
                          formatter={(value) => [rupees(Number(value)), "Sales"]}
                        />
                        <Bar dataKey="value" fill="var(--primary)" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Panel>

              <Panel className="flex flex-col gap-gutter-md p-gutter-lg">
                <div>
                  <p className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">Menu intelligence</p>
                  <h2 className="font-headline text-title-lg text-on-surface">Top performers</h2>
                </div>
                {topItems.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center gap-gutter-xs rounded-control border border-dashed border-outline-variant p-gutter-lg text-center text-on-surface-variant">
                    <Icon name="restaurant_menu" size={32} />
                    <p className="font-body text-body-md">No completed orders yet.</p>
                    <p className="font-label text-label-sm">Paid bills will rank top dishes here.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-outline-variant/60">
                    {topItems.map((item, index) => (
                      <div key={item.name} className="flex items-center gap-gutter-md py-gutter-sm first:pt-0 last:pb-0">
                        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-control bg-surface-container font-mono text-mono-sm font-semibold text-on-surface-variant">
                          {String(index + 1).padStart(2, "0")}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-title text-title-md text-on-surface">{item.name}</p>
                          <p className="font-label text-label-sm text-on-surface-variant">
                            {item.qty} {item.qty === 1 ? "unit sold" : "units sold"}
                          </p>
                        </div>
                        <p className="font-mono text-mono-md font-semibold tabular-nums text-on-surface">
                          {rupees(item.amount)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </Panel>
            </div>

            {/* Payment mix */}
            <div className="flex flex-col gap-gutter-md">
              <div>
                <p className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">Collections</p>
                <h2 className="font-headline text-title-lg text-on-surface">Payment mix</h2>
              </div>
              <div className="grid gap-gutter-md md:grid-cols-3">
                {paymentRows.map(p => (
                  <Panel key={p.name} className="p-gutter-lg">
                    <div className="flex justify-between font-label text-label-md">
                      <span>{p.name}</span>
                      <span className="text-on-surface-variant">{p.percent}%</span>
                    </div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-container">
                      <div className={`h-2 rounded-full ${p.color}`} style={{ width: `${p.percent}%` }} />
                    </div>
                    <p className="mt-3 font-mono text-headline-md font-bold tabular-nums">{rupees(p.value)}</p>
                  </Panel>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
