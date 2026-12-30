import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Table } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useAppData, useTableViews } from "../data/AppData";
import { Button } from "../components/ui/Button";
import { FilterTabs } from "../components/ui/FilterTabs";
import { StatusBadge, type TableStatus } from "../components/ui/StatusBadge";
import { useToast } from "../components/ui/Toast";
import { TopBarSlot } from "../components/layout/TopBar";
import { TableCard } from "../components/tables/TableCard";
import { ConfirmModal } from "../components/ui/ConfirmModal";
import { TableFormModal, type TableForm } from "../components/tables/TableFormModal";
import { TableHistoryModal } from "../components/tables/TableHistoryModal";
import { TransferTableModal } from "../components/tables/TransferTableModal";

type Filter = "all" | TableStatus;

export function Tables() {
  const { user } = useAuth(); const navigate = useNavigate(); const toast = useToast();
  const { actions } = useAppData();
  const tables = useTableViews();
  const [filter, setFilter] = useState<Filter>("all");
  const [formFor, setFormFor] = useState<Table | null | undefined>(undefined); // undefined = closed, null = add
  const [transferOpen, setTransferOpen] = useState(false);
  const [historyFor, setHistoryFor] = useState<Table | null>(null);
  const [delTable, setDelTable] = useState<Table | null>(null); const [delErr, setDelErr] = useState("");
  const isAdmin = user?.role === "admin";

  const count = (s: TableStatus) => tables.filter(t => t.status === s).length;
  const visible = useMemo(() => tables.filter(t => filter === "all" || t.status === filter), [tables, filter]);

  const save = async (v: TableForm) => {
    const r = await actions.saveTable({ name: v.name, capacity: v.capacity, zone: v.zone }, formFor?.id);
    if (!r.ok) return toast(r.error, "error");
    toast(formFor ? `${v.name} updated` : `${v.name} added`); setFormFor(undefined);
  };
  const transfer = async (fromId: string, toId: string) => {
    const r = await actions.transferOrder(fromId, toId);
    if (!r.ok) return toast(r.error, "error");
    toast("Order moved to the new table"); setTransferOpen(false);
  };

  return <>
    <TopBarSlot>
      <span className="hidden md:inline-flex"><StatusBadge status="free" text={`${count("free")} Free`} bordered={false} /></span>
      <span className="hidden md:inline-flex"><StatusBadge status="open" text={`${count("open")} Occupied`} bordered={false} /></span>
      <span className="hidden md:inline-flex"><StatusBadge status="billed" text={`${count("billed")} Billed`} bordered={false} /></span>
    </TopBarSlot>

    <section className="flex flex-col justify-between gap-gutter-lg md:flex-row md:items-center">
      <FilterTabs label="Filter tables by status" value={filter} onChange={setFilter} tabs={[
        { value: "all", label: "All", count: tables.length }, { value: "free", label: "Free", count: count("free") },
        { value: "open", label: "Occupied", count: count("open") }, { value: "billed", label: "Billed", count: count("billed") }]} />
      <div className="flex flex-wrap items-center gap-gutter-sm">
        <Button variant="secondary" icon="history" onClick={() => navigate("/orders/history")}>Order history</Button>
        <Button variant="secondary" icon="swap_horiz" onClick={() => setTransferOpen(true)}>Transfer table</Button>
        <Button variant="secondary" icon="takeout_dining" onClick={() => navigate("/pos?type=takeaway")}>New takeaway</Button>
        <Button variant="secondary" icon="moped" onClick={() => navigate("/pos?type=delivery")}>New delivery</Button>
        {isAdmin && <Button icon="add" onClick={() => setFormFor(null)}>Add table</Button>}
      </div>
    </section>

    {visible.length === 0
      ? <p className="rounded-card border-[1.5px] border-dashed border-outline-variant p-section text-center font-body text-body-md text-on-surface-variant">No tables with this status.</p>
      : <section className="grid grid-cols-1 items-stretch gap-gutter-lg sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {visible.map(t => <TableCard key={t.id} table={t} canEdit={isAdmin}
          onStart={() => navigate(`/pos?table=${t.id}`)} onOpen={() => navigate(`/pos?table=${t.id}`)}
          onPay={() => navigate(t.invoice_id ? `/payment/${t.invoice_id}` : "/invoices")} onEdit={setFormFor} onHistory={setHistoryFor} />)}
      </section>}

    <TableFormModal open={formFor !== undefined} table={formFor} existingNames={tables.map(t => t.name)} onClose={() => setFormFor(undefined)} onSave={save} onDelete={() => { setDelErr(""); setDelTable(formFor ?? null); setFormFor(undefined); }} />
    <ConfirmModal open={!!delTable} title="Delete table?" error={delErr} onClose={() => setDelTable(null)} onConfirm={async () => { const r = await actions.deleteTable(delTable!.id); if (!r.ok) return setDelErr(r.error); toast(`${delTable!.name} deleted`); setDelTable(null); }}>{delTable?.name} will be removed from the floor. Tables with an open order can't be deleted.</ConfirmModal>
    <TransferTableModal open={transferOpen} tables={tables} onClose={() => setTransferOpen(false)} onTransfer={transfer} />
    <TableHistoryModal table={historyFor} onClose={() => setHistoryFor(null)} />
  </>;
}
