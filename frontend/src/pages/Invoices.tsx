import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useAppData } from "../data/AppData";
import { dayKey, fmtDateTime, rupees } from "../lib/format";
import { Button } from "../components/ui/Button";
import { DataTable } from "../components/ui/DataTable";
import { FilterTabs } from "../components/ui/FilterTabs";
import { Panel } from "../components/ui/Panel";
import { Pill } from "../components/ui/Pill";
import { SearchInput } from "../components/ui/SearchInput";
import { useToast } from "../components/ui/Toast";
import { TopBarSlot } from "../components/layout/TopBar";
import { VoidInvoiceModal } from "../components/billing/VoidInvoiceModal";
import type { Invoice } from "../data/types";

type Tab = "all" | "paid" | "unpaid" | "void";
export function Invoices() {
  const { state, actions } = useAppData(); const { user } = useAuth(); const navigate = useNavigate(); const toast = useToast();
  const [q, setQ] = useState(""); const [tab, setTab] = useState<Tab>("all"); const [date, setDate] = useState(dayKey(new Date().toISOString()));
  const [voiding, setVoiding] = useState<Invoice | null>(null);
  const day = useMemo(() => state.invoices.filter(i => !date || dayKey(i.createdAt) === date).filter(i => { const t = q.trim().toLowerCase(); return !t || i.no.toLowerCase().includes(t) || i.customerName.toLowerCase().includes(t) || i.phone.includes(t); }), [state.invoices, date, q]);
  const isUnpaid = (i: Invoice) => i.status === "unpaid" || i.status === "partial";
  const rows = day.filter(i => tab === "all" || (tab === "paid" ? i.status === "paid" : tab === "unpaid" ? isUnpaid(i) : i.status === "void"));
  const tone = (i: Invoice) => i.status === "paid" ? "free" : i.status === "void" ? "error" : "billed";
  return <>
    <TopBarSlot><Button icon="add" onClick={() => navigate("/tables")}>New Bill</Button></TopBarSlot>
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-center gap-gutter-md">
        <SearchInput value={q} onChange={setQ} placeholder="Search bill no, customer or phone" />
        <input type="date" aria-label="Bill date" value={date} onChange={e => setDate(e.target.value)} className="min-h-11 rounded-control border-[1.5px] border-outline-variant bg-surface-lowest px-gutter-md font-body text-body-md outline-none focus:border-primary" />
        {date && <Button variant="ghost" size="sm" onClick={() => setDate("")}>All dates</Button>}
      </div>
      <FilterTabs label="Bill status" value={tab} onChange={setTab} tabs={[
        { value: "all", label: "All", count: day.length }, { value: "paid", label: "Paid", count: day.filter(i => i.status === "paid").length },
        { value: "unpaid", label: "Unpaid", count: day.filter(isUnpaid).length }, { value: "void", label: "Voided", count: day.filter(i => i.status === "void").length }]} />
      <Panel className="overflow-hidden"><DataTable rows={rows} rowKey={i => i.id} empty={{ icon: "receipt_long", title: "No bills found", text: "Try another date or filter." }} columns={[
        { header: "Bill", cell: i => <span className="font-mono text-mono-md">{i.no}</span> },
        { header: "Time", cell: i => <span className="font-body text-body-md text-on-surface-variant">{fmtDateTime(i.createdAt)}</span> },
        { header: "Customer", cell: i => <div><p className="font-title text-title-md">{i.customerName || "Walk-in"}</p><p className="font-label text-label-sm text-on-surface-variant">{i.typeLabel}{i.tableName ? ` · ${i.tableName}` : ""}</p></div> },
        { header: "Total", align: "right", cell: i => <span className="font-mono text-mono-md tabular-nums">{rupees(i.grandTotal)}</span> },
        { header: "Status", cell: i => <Pill tone={tone(i)}>{i.status === "partial" ? "Part paid" : i.status[0].toUpperCase() + i.status.slice(1)}</Pill> },
        { header: "Actions", align: "right", cell: i => <div className="flex flex-wrap justify-end gap-gutter-xs">
          {isUnpaid(i) && <Link to={`/payment/${i.id}`}><Button size="sm">Collect</Button></Link>}
          <Link to={`/receipt/${i.id}`}><Button size="sm" variant="secondary">View</Button></Link>
          <Link to={`/receipt/${i.id}?print=1`}><Button size="sm" variant="secondary" icon="print">Reprint</Button></Link>
          {user?.role === "admin" && i.status !== "void" && <Button size="sm" variant="danger" onClick={() => setVoiding(i)}>Void</Button>}
        </div> },
      ]} /></Panel>
    </div>
    <VoidInvoiceModal invoice={voiding} onClose={() => setVoiding(null)} onConfirm={async reason => { const r = await actions.voidInvoice(voiding!.id, reason); if (!r.ok) toast(r.error, "error"); else { toast("Bill voided"); setVoiding(null); } }} />
  </>;
}
