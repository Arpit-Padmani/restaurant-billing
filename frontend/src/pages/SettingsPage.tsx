import { useState } from "react";
import { Link } from "react-router-dom";
import { useAppData } from "../data/AppData";
import { Button } from "../components/ui/Button";
import { Icon } from "../components/ui/Icon";
import { InputField } from "../components/ui/InputField";
import { Panel } from "../components/ui/Panel";
import { useToast } from "../components/ui/Toast";

const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export function SettingsPage() {
  const { state, actions } = useAppData(); const toast = useToast(); const s = state.settings;
  const [f, setF] = useState({ name: s.name, address: s.address, phone: s.phone, gstin: s.gstin, taxRate: String(s.taxRate), invoicePrefix: s.invoicePrefix, upiId: s.upiId });
  const [err, setErr] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF(p => ({ ...p, [k]: e.target.value }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); const x: Record<string, string> = {}; const tax = Number(f.taxRate);
    if (!f.name.trim()) x.name = "Enter the restaurant name.";
    const g = f.gstin.trim().toUpperCase();
    if (g && !GSTIN.test(g)) x.gstin = "Enter a valid 15-character GSTIN.";
    if (f.taxRate.trim() === "" || !Number.isFinite(tax) || tax < 0 || tax > 28) x.taxRate = "Enter a rate between 0 and 28.";
    if (!/^[A-Za-z0-9]{2,6}$/.test(f.invoicePrefix.trim())) x.invoicePrefix = "Use 2–6 letters or numbers.";
    setErr(x); if (Object.keys(x).length) return;
    setSaving(true);
    try {
      const r = await actions.saveSettings({ ...s, name: f.name.trim(), address: f.address.trim(), phone: f.phone.trim(), gstin: g, taxRate: tax, invoicePrefix: f.invoicePrefix.trim().toUpperCase(), upiId: f.upiId.trim() });
      if (!r.ok) return toast(r.error, "error");
      toast("Settings saved");
    } finally { setSaving(false); }
  };
  return <div className="mx-auto flex max-w-2xl flex-col gap-gutter-lg">
    <form onSubmit={submit} noValidate className="flex flex-col gap-gutter-lg">
      <Panel className="grid grid-cols-1 gap-gutter-lg p-gutter-xl sm:grid-cols-2">
        <div className="sm:col-span-2"><InputField label="Restaurant name" value={f.name} error={err.name} onChange={set("name")} /></div>
        <div className="sm:col-span-2"><InputField label="Address" value={f.address} onChange={set("address")} /></div>
        <InputField label="Phone" type="tel" value={f.phone} onChange={set("phone")} />
        <InputField label="GSTIN" value={f.gstin} error={err.gstin} onChange={e => setF(p => ({ ...p, gstin: e.target.value.toUpperCase() }))} maxLength={15} />
        <InputField label="Tax rate (%)" type="number" min={0} max={28} step="any" value={f.taxRate} error={err.taxRate} onChange={set("taxRate")} />
        <InputField label="Invoice prefix" value={f.invoicePrefix} error={err.invoicePrefix} onChange={e => setF(p => ({ ...p, invoicePrefix: e.target.value.toUpperCase() }))} maxLength={6} />
        <div className="sm:col-span-2"><InputField label="UPI ID" value={f.upiId} onChange={set("upiId")} /></div>
      </Panel>
      <div className="flex justify-end"><Button type="submit" loading={saving}>{saving ? "Saving…" : "Save settings"}</Button></div>
    </form>
    <Link to="/settings/users"><Panel className="flex items-center gap-gutter-md p-gutter-lg transition-colors hover:border-primary">
      <Icon name="badge" size={24} className="text-primary" />
      <div className="flex-1"><p className="font-title text-title-md">Staff users</p><p className="font-body text-body-md text-on-surface-variant">Manage accounts, roles and access.</p></div>
      <Icon name="chevron_right" className="text-on-surface-variant" />
    </Panel></Link>
  </div>;
}
