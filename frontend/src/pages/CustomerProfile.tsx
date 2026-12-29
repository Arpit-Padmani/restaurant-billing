import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useAppData } from "../data/AppData";
import { fmtDate, fmtDateTime, fmtPhone, rupees, rupeesShort } from "../lib/format";
import { ConfirmModal } from "../components/ui/ConfirmModal";
import { useToast } from "../components/ui/Toast";
import { Alert } from "../components/ui/Alert";
import { Avatar } from "../components/ui/Avatar";
import { Button } from "../components/ui/Button";
import { DataTable } from "../components/ui/DataTable";
import { Panel, PanelHeader } from "../components/ui/Panel";
import { Pill } from "../components/ui/Pill";
import { usePageTitle } from "../components/layout/PageTitle";
import { CustomerFormModal } from "./Customers";

export function CustomerProfile() {
  const { id } = useParams(); const toast = useToast(); const [del, setDel] = useState(false); const [delErr, setDelErr] = useState(""); const { state, actions } = useAppData(); const { user } = useAuth(); const navigate = useNavigate();
  const c = state.customers.find(x => x.id === id); const [edit, setEdit] = useState(false);
  usePageTitle(c?.name ?? null);
  if (!c) return <Alert title="Customer not found"><Link className="underline" to="/customers">Back to customers</Link></Alert>;
  const paid = state.invoices.filter(i => i.customerId === c.id && i.status === "paid");
  const avg = paid.length ? Math.round(paid.reduce((t, i) => t + i.grandTotal, 0) / paid.length) : 0;
  const Stat = ({ k, v }: { k: string; v: string }) => <div className="rounded-card border-[1.5px] border-outline-variant bg-surface-lowest p-gutter-lg"><p className="font-label text-label-md text-on-surface-variant">{k}</p><p className="font-mono text-headline-md font-bold tabular-nums">{v}</p></div>;
  return <div className="flex flex-col gap-gutter-xl">
    <div className="flex flex-wrap items-center justify-between gap-gutter-md">
      <div className="flex items-center gap-gutter-md"><Avatar name={c.name} size={56} /><div><h2 className="font-headline text-headline-md">{c.name}</h2><p className="font-body text-body-md text-on-surface-variant">{fmtPhone(c.phone)}{c.email ? ` · ${c.email}` : ""}</p></div></div>
      <div className="flex gap-gutter-sm"><Button variant="secondary" icon="edit" onClick={() => setEdit(true)}>Edit</Button>{user?.role === "admin" && <Button variant="danger" icon="delete" onClick={() => { setDelErr(""); setDel(true); }}>Delete</Button>}</div>
    </div>
    {c.notes && <Panel className="p-gutter-lg"><p className="font-label text-label-md text-on-surface-variant">Notes</p><p className="font-body text-body-md">{c.notes}</p></Panel>}
    <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-3"><Stat k="Visits" v={String(paid.length || c.visits)} /><Stat k="Total spend" v={rupeesShort(c.spend)} /><Stat k="Average bill" v={rupeesShort(avg)} /></div>
    <Panel className="overflow-hidden"><div className="border-b-[1.5px] border-outline-variant p-gutter-lg"><PanelHeader title="Visit history" /></div>
      <DataTable rows={paid} rowKey={i => i.id} empty={{ icon: "history", title: "No paid visits yet", text: "Paid bills will show up here." }} columns={[
        { header: "Date", cell: i => fmtDateTime(i.createdAt) }, { header: "Bill", cell: i => <Link className="font-mono text-primary underline" to={`/receipt/${i.id}`}>{i.no}</Link> },
        { header: "Items", cell: i => <span className="font-body text-body-md text-on-surface-variant">{i.lines.map(l => `${l.qty}× ${l.name}`).join(", ")}</span> },
        { header: "Total", align: "right", cell: i => <span className="font-mono tabular-nums">{rupees(i.grandTotal)}</span> }]} /></Panel>
    <ConfirmModal open={del} title="Delete customer?" error={delErr} onClose={() => setDel(false)} onConfirm={async () => { const r = await actions.deleteCustomer(c.id); if (!r.ok) return setDelErr(r.error); toast(`${c.name} deleted`); navigate("/customers"); }}>{c.name} will be removed. Customers with bills can't be deleted.</ConfirmModal>
    {edit && <CustomerFormModal open id={c.id} onClose={() => setEdit(false)} />}
  </div>;
}
