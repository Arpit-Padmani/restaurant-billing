import { useState } from "react";
import { useAppData } from "../data/AppData";
import { useAuth } from "../context/AuthContext";
import type { Role } from "../api/client";
import { Avatar } from "../components/ui/Avatar";
import { Button, IconButton } from "../components/ui/Button";
import { ConfirmModal } from "../components/ui/ConfirmModal";
import { DataTable } from "../components/ui/DataTable";
import { InputField, SelectField } from "../components/ui/InputField";
import { Modal } from "../components/ui/Modal";
import { Panel } from "../components/ui/Panel";
import { Pill } from "../components/ui/Pill";
import { useToast } from "../components/ui/Toast";
import { TopBarSlot } from "../components/layout/TopBar";

const ROLES: Role[] = ["admin", "cashier", "waiter", "kitchen"];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function StaffModal({ id, onClose }: { id?: string; onClose: () => void }) {
  const { state, actions } = useAppData(); const { user } = useAuth(); const toast = useToast();
  const cur = state.staff.find(s => s.id === id);
  const [f, setF] = useState({ name: cur?.name ?? "", email: cur?.email ?? "", role: (cur?.role ?? "cashier") as Role, password: "", active: cur?.active ?? true });
  const [err, setErr] = useState<Record<string, string>>({});
  const isSelf = !!cur && cur.email.toLowerCase() === user?.email.toLowerCase();
  const save = async () => {
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = "Enter the name.";
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = "Enter a valid email.";
    if (!id && !f.password) e.password = "Set a password (min 8 characters).";
    else if (f.password && f.password.length < 8) e.password = "Password must be at least 8 characters.";
    if (isSelf && !f.active) e.active = "You can't deactivate your own account.";
    setErr(e); if (Object.keys(e).length) return;
    const r = await actions.saveStaff({ name: f.name.trim(), email: f.email.trim(), role: f.role, active: f.active, password: f.password || undefined }, id);
    if (!r.ok) return setErr({ form: r.error });
    toast(id ? "User updated" : "User added"); onClose();
  };
  return <Modal open title={id ? "Edit user" : "Add user"} onClose={onClose} confirmLabel="Save" onConfirm={save}>
    {err.form && <p role="alert" className="rounded-control bg-error-container p-gutter-md font-label text-label-md text-on-error-container">{err.form}</p>}
    <InputField label="Full name" value={f.name} error={err.name} onChange={e => setF({ ...f, name: e.target.value })} autoFocus />
    <InputField label="Email" type="email" value={f.email} error={err.email} onChange={e => setF({ ...f, email: e.target.value })} />
    <SelectField label="Role" value={f.role} onChange={e => setF({ ...f, role: e.target.value as Role })}>{ROLES.map(r => <option key={r} value={r}>{cap(r)}</option>)}</SelectField>
    <InputField label={id ? "New password (optional)" : "Password"} type="password" autoComplete="new-password" value={f.password} error={err.password} onChange={e => setF({ ...f, password: e.target.value })} />
    <div><label className="flex items-center gap-gutter-sm font-label text-label-lg"><input type="checkbox" checked={f.active} disabled={isSelf} onChange={e => setF({ ...f, active: e.target.checked })} />Active</label>
      {err.active && <p className="font-label text-label-sm text-error">{err.active}</p>}</div>
  </Modal>;
}

export function StaffUsers() {
  const { state, actions } = useAppData(); const { user: me } = useAuth(); const toast = useToast();
  const [del, setDel] = useState<(typeof state.staff)[number] | null>(null); const [delErr, setDelErr] = useState(""); const [edit, setEdit] = useState<string | null | undefined>(undefined);
  return <>
    <TopBarSlot><Button icon="person_add" onClick={() => setEdit(null)}>Add User</Button></TopBarSlot>
    <Panel className="overflow-hidden"><DataTable rows={state.staff} rowKey={u => u.id} empty={{ icon: "badge", title: "No staff users", text: "Add your first user." }} columns={[
      { header: "Name", cell: u => <div className="flex items-center gap-gutter-md"><Avatar name={u.name} /><span className="font-title text-title-md">{u.name}</span></div> },
      { header: "Email", cell: u => <span className="font-body text-body-md text-on-surface-variant">{u.email}</span> },
      { header: "Role", cell: u => <Pill tone="primary">{cap(u.role)}</Pill> },
      { header: "Status", cell: u => <Pill tone={u.active ? "free" : "neutral"}>{u.active ? "Active" : "Inactive"}</Pill> },
      { header: "", align: "right", cell: u => <div className="flex justify-end gap-gutter-xs"><Button size="sm" variant="secondary" icon="edit" onClick={() => setEdit(u.id)}>Edit</Button><IconButton icon="delete" label={`Delete ${u.name}`} onClick={() => { setDelErr(""); setDel(u); }} /></div> },
    ]} /></Panel>
    <ConfirmModal open={!!del} title="Delete user?" error={delErr} onClose={() => setDel(null)} onConfirm={async () => { const r = await actions.deleteStaff(del!.id); if (!r.ok) return setDelErr(r.error); toast(`${del!.name} deleted`); setDel(null); }}>{del?.name} will no longer be able to sign in. To keep their history, set them Inactive instead.</ConfirmModal>
    {edit !== undefined && <StaffModal key={edit ?? "new"} id={edit ?? undefined} onClose={() => setEdit(undefined)} />}
  </>;
}
