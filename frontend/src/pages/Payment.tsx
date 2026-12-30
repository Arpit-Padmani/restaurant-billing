import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useAppData } from "../data/AppData";
import type { PayMode } from "../data/types";
import { rupees, toPaise } from "../lib/format";
import { downloadInvoicePdf } from "../lib/invoicePdf";
import { Alert } from "../components/ui/Alert";
import { Button } from "../components/ui/Button";
import { InputField } from "../components/ui/InputField";
import { Panel, PanelHeader } from "../components/ui/Panel";
import { Pill } from "../components/ui/Pill";
import { Icon } from "../components/ui/Icon";
import { useToast } from "../components/ui/Toast";
import { TopBarSlot } from "../components/layout/TopBar";
import { BillRows } from "../components/billing/BillRows";

type Mode = PayMode | "split";
const MODES: { id: Mode; label: string; icon: string }[] = [
  { id: "cash", label: "Cash", icon: "payments" }, { id: "upi", label: "UPI", icon: "qr_code_2" },
  { id: "card", label: "Card", icon: "credit_card" }, { id: "split", label: "Split", icon: "call_split" },
];

export function Payment() {
  const { invoiceId } = useParams(); const navigate = useNavigate(); const toast = useToast(); const { user } = useAuth();
  const { state, actions } = useAppData();
  const inv = state.invoices.find(i => i.id === invoiceId);
  const [mode, setMode] = useState<Mode>("cash");
  const [tendered, setTendered] = useState("");
  const [ref, setRef] = useState("");
  const [split, setSplit] = useState<{ cash: string; upi: string; card: string }>({ cash: "", upi: "", card: "" });
  const [err, setErr] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!inv) return <Alert title="Bill not found"><Link className="underline" to="/invoices">Back to bills</Link></Alert>;
  const paid = inv.payments.reduce((t, p) => t + p.amount, 0);
  const balance = inv.grandTotal - paid;
  if (inv.status === "void") return <Alert title={`${inv.no} is void`}>It cannot take payments. <Link className="underline" to={`/receipt/${inv.id}`}>View it</Link></Alert>;
  if (balance <= 0) return <Alert title={`${inv.no} is fully paid`}><Link className="underline" to={`/receipt/${inv.id}`}>Open receipt</Link></Alert>;

  const cashIn = toPaise(tendered); const change = Math.max(0, cashIn - balance);
  const splitTotal = toPaise(split.cash) + toPaise(split.upi) + toPaise(split.card);
  const quick = [balance, Math.ceil(balance / 10000) * 10000, 50000, 100000].filter((v, i, a) => v >= balance && a.indexOf(v) === i).slice(0, 4);

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault(); setErr("");
    let entries: { mode: PayMode; amount: number; reference: string }[] = [];
    if (mode === "cash") {
      if (cashIn <= 0) return setErr("Enter the cash received.");
      entries = [{ mode: "cash", amount: Math.min(cashIn, balance), reference: "" }]; // change is handed back, not stored
    } else if (mode === "upi" || mode === "card") {
      entries = [{ mode, amount: balance, reference: ref.trim() }];
    } else {
      entries = (["cash", "upi", "card"] as PayMode[]).map(m => ({ mode: m, amount: toPaise(split[m]), reference: "" })).filter(x => x.amount > 0);
      if (!entries.length) return setErr("Enter at least one amount.");
      if (splitTotal > balance) return setErr(`Split total is ${rupees(splitTotal - balance)} more than the balance.`);
    }
    setSubmitting(true);
    try {
      const r = await actions.addPayments(inv.id, entries);
      if (!r.ok) return setErr(r.error);
      if (r.value.paid) { toast("Payment complete"); navigate(`/receipt/${inv.id}?print=1`); }
      else { toast(`Part payment saved. ${rupees(r.value.balance)} still due.`); setTendered(""); setSplit({ cash: "", upi: "", card: "" }); }
    } finally { setSubmitting(false); }
  };

  return <>
    <TopBarSlot><Pill tone="billed">{inv.no}</Pill><Button variant="secondary" icon="arrow_back" onClick={() => inv.orderId ? navigate(`/billing/${inv.orderId}`) : navigate("/invoices")}>Back to bill</Button></TopBarSlot>
    <form onSubmit={submit} className="grid grid-cols-1 items-start gap-gutter-xl lg:grid-cols-[1fr_400px]">
      <Panel className="flex flex-col gap-gutter-lg p-gutter-lg">
        <PanelHeader title="Collect payment" subtitle={paid ? `${rupees(paid)} already received` : "Choose how the customer is paying"} />
        <div role="tablist" className="grid grid-cols-2 gap-gutter-sm sm:grid-cols-4">
          {MODES.map(m => <button key={m.id} type="button" role="tab" aria-selected={mode === m.id} onClick={() => { setMode(m.id); setErr(""); }}
            className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-card border-[1.5px] font-label text-label-lg ${mode === m.id ? "border-primary bg-secondary-container/40 text-primary" : "border-outline-variant bg-surface-lowest text-on-surface hover:border-primary"}`}>
            <Icon name={m.icon} />{m.label}</button>)}
        </div>

        {mode === "cash" && <div className="flex flex-col gap-gutter-md">
          <InputField label="Cash received (₹)" type="number" min={0} inputMode="decimal" value={tendered} onChange={e => setTendered(e.target.value)} autoFocus />
          <div className="flex flex-wrap gap-gutter-xs">{quick.map(q => <Button key={q} type="button" variant="outline" size="sm" onClick={() => setTendered(String(q / 100))}>{q === balance ? "Exact " : ""}{rupees(q)}</Button>)}</div>
          <div className="flex items-center justify-between rounded-control bg-surface-low p-gutter-md"><span className="font-body text-body-md text-on-surface-variant">{cashIn && cashIn < balance ? "Balance after this" : "Change to return"}</span>
            <span className="font-mono text-title-lg font-bold tabular-nums">{rupees(cashIn && cashIn < balance ? balance - cashIn : change)}</span></div>
        </div>}

        {(mode === "upi" || mode === "card") && <div className="flex flex-col gap-gutter-md">
          {mode === "upi" && <p className="font-body text-body-md text-on-surface-variant">Ask the customer to pay <b className="font-mono">{rupees(balance)}</b> to <b className="font-mono">{state.settings.upiId}</b>.</p>}
          <InputField label={mode === "upi" ? "UPI reference (optional)" : "Card last 4 / approval code (optional)"} value={ref} onChange={e => setRef(e.target.value)} />
        </div>}

        {mode === "split" && <div className="flex flex-col gap-gutter-md">
          {(["cash", "upi", "card"] as PayMode[]).map(m => <InputField key={m} label={`${m.toUpperCase()} amount (₹)`} type="number" min={0} value={split[m]} onChange={e => setSplit(s => ({ ...s, [m]: e.target.value }))} />)}
          <div className="flex items-center justify-between rounded-control bg-surface-low p-gutter-md"><span className="font-body text-body-md text-on-surface-variant">Still to collect</span><span className="font-mono text-title-lg font-bold tabular-nums">{rupees(Math.max(0, balance - splitTotal))}</span></div>
        </div>}

        {err && <p role="alert" className="font-label text-label-md text-error">{err}</p>}
      </Panel>

      <Panel as="aside" className="flex flex-col gap-gutter-lg p-gutter-lg lg:sticky lg:top-24">
        <h2 className="font-headline text-headline-md text-on-surface">Bill {inv.no}</h2>
        <BillRows bill={inv} taxRate={inv.taxRate} itemCount={inv.lines.length} couponCode={inv.couponCode} />
        {paid > 0 && <div className="flex justify-between font-body text-body-md text-on-surface-variant"><span>Already paid</span><span className="font-mono">−{rupees(paid)}</span></div>}
        <div className="flex items-center justify-between border-t-[1.5px] border-outline-variant pt-gutter-md"><span className="font-headline text-title-lg">Amount due</span><span className="font-mono text-headline-lg font-bold tabular-nums">{rupees(balance)}</span></div>
        <div className="flex flex-col gap-gutter-sm">
          <Button type="submit" size="lg" full icon="print" loading={submitting}>{submitting ? "Processing Payment…" : "Complete Payment & Print Receipt"}</Button>
          <Button variant="secondary" full icon="download" onClick={() => downloadInvoicePdf(inv, state.settings)}>Download Invoice PDF</Button>
        </div>
      </Panel>
    </form>
  </>;
}
