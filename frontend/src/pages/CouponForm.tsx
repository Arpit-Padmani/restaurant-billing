import { useState } from "react";
import { useAppData } from "../data/AppData";
import { fromPaise, toPaise } from "../lib/format";
import { Modal } from "../components/ui/Modal";
import { InputField, SelectField } from "../components/ui/InputField";
import { useToast } from "../components/ui/Toast";

/** Add / edit a coupon in a dialog. Coupons are general: staff enter the code at the last step of billing. */
export function CouponFormModal({ id, onClose }: { id?: string; onClose: () => void }) {
  const toast = useToast(); const { state, actions } = useAppData();
  const cur = state.coupons.find(c => c.id === id); const today = new Date().toLocaleDateString("en-CA");
  const [f, setF] = useState(() => cur ? {
    code: cur.code, type: cur.type, value: cur.type === "flat" ? fromPaise(cur.value) : String(cur.value), max: cur.maxDiscount ? fromPaise(cur.maxDiscount) : "", min: fromPaise(cur.minOrder),
    from: cur.validFrom, to: cur.validTo, limit: String(cur.usageLimit), active: cur.active,
  } : { code: "", type: "flat" as "flat" | "percent", value: "", max: "", min: "0", from: today, to: "", limit: "1", active: true });
  const [err, setErr] = useState<Record<string, string>>({});
  const set = (k: string, v: string | boolean) => setF(p => ({ ...p, [k]: v }));

  const submit = async () => {
    const x: Record<string, string> = {}; const v = Number(f.value);
    if (!/^[A-Za-z0-9]{3,20}$/.test(f.code.trim())) x.code = "Use 3–20 letters or numbers, no spaces.";
    if (!(v > 0)) x.value = "Enter a value above 0."; else if (f.type === "percent" && v > 100) x.value = "Percent can't be above 100.";
    if (Number(f.min) < 0) x.min = "Can't be negative.";
    if (!f.from) x.from = "Pick a start date."; if (!f.to) x.to = "Pick an end date."; else if (f.to < f.from) x.to = "End date can't be before the start date.";
    if (!(parseInt(f.limit) >= 1)) x.limit = "At least 1.";
    setErr(x); if (Object.keys(x).length) return;
    const r = await actions.saveCoupon({ code: f.code, type: f.type, value: f.type === "flat" ? toPaise(f.value) : v, maxDiscount: f.type === "percent" && f.max ? toPaise(f.max) : null, minOrder: toPaise(f.min),
      validFrom: f.from, validTo: f.to, usageLimit: parseInt(f.limit), active: f.active }, id);
    if (!r.ok) return setErr({ code: r.error });
    toast(id ? "Coupon updated" : "Coupon created"); onClose();
  };
  return <Modal open wide title={id ? "Edit coupon" : "Create coupon"} onClose={onClose} confirmLabel={id ? "Save changes" : "Create coupon"} onConfirm={submit}>
    <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
      <div className="sm:col-span-2"><InputField label="Coupon code" value={f.code} error={err.code} onChange={e => set("code", e.target.value.toUpperCase())} autoFocus /></div>
      <SelectField label="Type" value={f.type} onChange={e => set("type", e.target.value)}><option value="flat">Flat amount (₹)</option><option value="percent">Percentage (%)</option></SelectField>
      <InputField label={f.type === "flat" ? "Discount (₹)" : "Discount (%)"} type="number" min={0} value={f.value} error={err.value} onChange={e => set("value", e.target.value)} />
      {f.type === "percent" && <InputField label="Max discount (₹, optional)" type="number" min={0} value={f.max} onChange={e => set("max", e.target.value)} />}
      <InputField label="Minimum order (₹)" type="number" min={0} value={f.min} error={err.min} onChange={e => set("min", e.target.value)} />
      <InputField label="Valid from" type="date" value={f.from} error={err.from} onChange={e => set("from", e.target.value)} />
      <InputField label="Valid to" type="date" min={f.from || undefined} value={f.to} error={err.to} onChange={e => set("to", e.target.value)} />
      <InputField label="Usage limit" type="number" min={1} value={f.limit} error={err.limit} onChange={e => set("limit", e.target.value)} />
      <label className="flex items-center gap-gutter-sm font-label text-label-lg sm:col-span-2"><input type="checkbox" checked={f.active} onChange={e => set("active", e.target.checked)} />Active</label>
    </div>
  </Modal>;
}
