import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAppData } from "../data/AppData";
import { digits, fmtDate, fmtPhone, rupeesShort } from "../lib/format";
import { Avatar } from "../components/ui/Avatar";
import { Button } from "../components/ui/Button";
import { DataTable } from "../components/ui/DataTable";
import { InputField } from "../components/ui/InputField";
import { Modal } from "../components/ui/Modal";
import { Panel } from "../components/ui/Panel";
import { SearchInput } from "../components/ui/SearchInput";
import { useToast } from "../components/ui/Toast";
import { TopBarSlot } from "../components/layout/TopBar";

export function CustomerFormModal({ open, onClose, id }: { open: boolean; onClose: () => void; id?: string }) {
  const { state, actions } = useAppData(); const toast = useToast(); const navigate = useNavigate();
  const cur = state.customers.find(c => c.id === id);
  const [f, setF] = useState({ name: cur?.name ?? "", phone: cur?.phone ?? "", email: cur?.email ?? "", notes: cur?.notes ?? "" });
  const [err, setErr] = useState<Record<string, string>>({});
  const save = async () => {
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = "Enter the customer's name.";
    if (digits(f.phone).length !== 10) e.phone = "Phone must be 10 digits.";
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) e.email = "Enter a valid email.";
    setErr(e); if (Object.keys(e).length) return;
    const r = await actions.saveCustomer({ name: f.name.trim(), phone: f.phone, email: f.email.trim(), notes: f.notes.trim() }, id);
    if (!r.ok) return setErr({ phone: r.error });
    toast(id ? "Customer updated" : "Customer added"); onClose(); if (!id) navigate(`/customers/${r.value}`);
  };
  return <Modal open={open} title={id ? "Edit customer" : "Add customer"} onClose={onClose} confirmLabel="Save" onConfirm={save}>
    <InputField label="Full name" value={f.name} error={err.name} onChange={e => setF({ ...f, name: e.target.value })} autoFocus />
    <InputField label="Phone number" type="tel" inputMode="numeric" value={f.phone} error={err.phone} onChange={e => setF({ ...f, phone: e.target.value })} />
    <InputField label="Email (optional)" type="email" value={f.email} error={err.email} onChange={e => setF({ ...f, email: e.target.value })} />
    <InputField label="Notes (optional)" value={f.notes} onChange={e => setF({ ...f, notes: e.target.value })} />
  </Modal>;
}

export function Customers() {
  const { state } = useAppData(); const [q, setQ] = useState(""); const [adding, setAdding] = useState(false);
  const t = q.trim().toLowerCase();
  const rows = state.customers.filter(c => !t || c.name.toLowerCase().includes(t) || c.phone.includes(digits(t) || "∅"));
  return <>
    <TopBarSlot><Button icon="person_add" onClick={() => setAdding(true)}>Add Customer</Button></TopBarSlot>
    <div className="flex flex-col gap-gutter-lg">
      <SearchInput value={q} onChange={setQ} placeholder="Search by name or phone" />
      <Panel className="overflow-hidden"><DataTable rows={rows} rowKey={c => c.id} empty={{ icon: "group", title: "No customers", text: "Add one to start tracking visits and coupons." }} columns={[
        { header: "Customer", cell: c => <div className="flex items-center gap-gutter-md"><Avatar name={c.name} /><div><p className="font-title text-title-md">{c.name}</p><p className="font-body text-body-md text-on-surface-variant">{fmtPhone(c.phone)}</p></div></div> },
        { header: "Visits", align: "center", cell: c => <span className="font-mono text-mono-md">{c.visits}</span> },
        { header: "Total spend", align: "right", cell: c => <span className="font-mono text-mono-md tabular-nums">{rupeesShort(c.spend)}</span> },
        { header: "Last visit", cell: c => <span className="font-body text-body-md text-on-surface-variant">{c.lastVisit ? fmtDate(c.lastVisit) : "—"}</span> },
        { header: "", align: "right", cell: c => <Link to={`/customers/${c.id}`}><Button size="sm" variant="secondary">View Profile</Button></Link> },
      ]} /></Panel>
    </div>
    {adding && <CustomerFormModal open onClose={() => setAdding(false)} />}
  </>;
}
