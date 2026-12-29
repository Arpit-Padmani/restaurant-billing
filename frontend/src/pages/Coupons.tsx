import { CouponFormModal } from "./CouponForm";
import { useState } from "react";
import { ConfirmModal } from "../components/ui/ConfirmModal";
import { useToast } from "../components/ui/Toast";
import { IconButton } from "../components/ui/Button";
import { useAppData } from "../data/AppData";
import type { Coupon } from "../data/types";
import { dayKey, fmtDate, rupeesShort } from "../lib/format";
import { Button } from "../components/ui/Button";
import { DataTable } from "../components/ui/DataTable";
import { Panel } from "../components/ui/Panel";
import { Pill } from "../components/ui/Pill";
import { TopBarSlot } from "../components/layout/TopBar";

export function couponStatus(c: Coupon) {
  const today = dayKey(new Date().toISOString());
  if (!c.active) return { label: "Inactive", tone: "neutral" as const };
  if (c.validTo < today) return { label: "Expired", tone: "error" as const };
  if (c.used >= c.usageLimit) return { label: "Used up", tone: "billed" as const };
  return { label: "Active", tone: "free" as const };
}

export function Coupons() {
  const { state, actions } = useAppData(); const toast = useToast();
  const [form, setForm] = useState<string | null | undefined>(undefined); // undefined closed, null add, id edit
  const [del, setDel] = useState<Coupon | null>(null); const [delErr, setDelErr] = useState("");
  return <>
    <TopBarSlot><Pill tone="primary">Admin Only</Pill><Button icon="add" onClick={() => setForm(null)}>Create Coupon</Button></TopBarSlot>
    <Panel className="overflow-hidden"><DataTable rows={state.coupons} rowKey={c => c.id} empty={{ icon: "local_activity", title: "No coupons", text: "Create your first coupon." }} columns={[
      { header: "Code", cell: c => <span className="font-mono text-mono-md font-semibold">{c.code}</span> },
      { header: "Discount", cell: c => c.type === "flat" ? `Flat ${rupeesShort(c.value)}` : `${c.value}%${c.maxDiscount ? ` (max ${rupeesShort(c.maxDiscount)})` : ""}` },
      { header: "Valid", cell: c => <span className="text-on-surface-variant">{fmtDate(c.validFrom)} – {fmtDate(c.validTo)}</span> },
      { header: "Used", align: "center", cell: c => <span className="font-mono">{c.used}/{c.usageLimit}</span> },
      { header: "Status", cell: c => { const s = couponStatus(c); return <Pill tone={s.tone}>{s.label}</Pill>; } },
      { header: "", align: "right", cell: c => <div className="flex items-center justify-end gap-gutter-xs"><Button size="sm" variant="secondary" icon="edit" onClick={() => setForm(c.id)}>Edit</Button><IconButton icon="delete" label={`Delete ${c.code}`} onClick={() => { setDelErr(""); setDel(c); }} /></div> },
    ]} /></Panel>
    {form !== undefined && <CouponFormModal key={form ?? "new"} id={form ?? undefined} onClose={() => setForm(undefined)} />}
    <ConfirmModal open={!!del} title="Delete coupon?" error={delErr} onClose={() => setDel(null)} onConfirm={async () => { const r = await actions.deleteCoupon(del!.id); if (!r.ok) return setDelErr(r.error); toast(`${del!.code} deleted`); setDel(null); }}>Coupon {del?.code} will be deleted. Coupons already used on a bill can't be deleted, only deactivated.</ConfirmModal>
  </>;
}
