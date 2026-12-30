import { useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAppData, invoiceForOrder } from "../data/AppData";
import { calculate, couponProblem } from "../lib/billing";
import { digits, fmtDate, fmtPhone, rupees, rupeesShort, toPaise } from "../lib/format";
import { downloadDraftBillPdf, downloadInvoicePdf } from "../lib/invoicePdf";
import { Alert } from "../components/ui/Alert";
import { Button } from "../components/ui/Button";
import { Avatar } from "../components/ui/Avatar";
import { DataTable, type Column } from "../components/ui/DataTable";
import { DietMark } from "../components/ui/DietMark";
import { InputField, SelectField } from "../components/ui/InputField";
import { Modal } from "../components/ui/Modal";
import { Panel, PanelHeader } from "../components/ui/Panel";
import { Pill } from "../components/ui/Pill";
import { useToast } from "../components/ui/Toast";
import { TopBarSlot } from "../components/layout/TopBar";
import { BillRows } from "../components/billing/BillRows";

export function Billing() {
  const { orderId } = useParams(); const navigate = useNavigate(); const toast = useToast();
  const { state, actions } = useAppData();
  const order = state.orders.find(o => o.id === orderId);
  const existing = order ? invoiceForOrder(state.invoices, order.id) : undefined;
  const locked = !!existing; // spec 5.6: to change coupon/discount, void and re-create (Admin)
  const lines = (order?.lines ?? []).filter(l => l.status !== "cancelled" && l.status !== "draft");
  const subtotal = lines.reduce((t, l) => t + l.qty * l.unitPrice, 0);

  const [customerId, setCustomerId] = useState<string | null>(existing?.customerId ?? order?.customerId ?? null);
  const [phone, setPhone] = useState(order?.phone ? fmtPhone(order.phone) : "");
  const [notFound, setNotFound] = useState(false);
  const [code, setCode] = useState(""); const [applied, setApplied] = useState<string | null>(null); const [codeErr, setCodeErr] = useState("");
  const [manual, setManual] = useState("0");
  const [custModal, setCustModal] = useState(false); const [cName, setCName] = useState(""); const [cPhone, setCPhone] = useState(""); const [cErr, setCErr] = useState<{ name?: string; phone?: string }>({});
  const [proceeding, setProceeding] = useState(false);
  const [custReqErr, setCustReqErr] = useState("");
  const customerPanelRef = useRef<HTMLDivElement>(null);

  const customer = state.customers.find(c => c.id === customerId) ?? null;
  const appliedCoupon = state.coupons.find(c => c.code === applied) ?? null;
  const eligible = useMemo(() => state.coupons.filter(c => !couponProblem(c, subtotal)), [state.coupons, customerId, subtotal]);
  const bill = existing ? { ...existing, taxable: existing.subtotal - existing.couponDiscount - existing.manualDiscount } : calculate(subtotal, appliedCoupon, toPaise(manual), state.settings.taxRate);

  if (!order) return <Alert title="Order not found">It may have been paid or removed. <Link className="underline" to="/tables">Back to tables</Link></Alert>;
  const platformName = order?.deliveryPlatform === "zomato" ? "Zomato" : order?.deliveryPlatform === "swiggy" ? "Swiggy" : order?.deliveryPlatform === "other" ? "Other" : "";
  const where = !order ? "" : order.type === "dine-in" ? `Table ${state.tables.find(t => t.id === order.tableId)?.name ?? ""}` : order.type === "delivery" ? `Delivery${platformName ? ` · ${platformName}` : ""}${order.platformOrderId ? ` #${order.platformOrderId}` : ""}` : "Takeaway";

  const find = () => {
    const d = digits(phone).slice(-10);
    if (d.length !== 10) { setNotFound(false); return toast("Enter a 10-digit phone number.", "error"); }
    const c = state.customers.find(x => x.phone === d);
    if (c) { setCustomerId(c.id); setNotFound(false); setCustReqErr(""); } else { setCustomerId(null); setNotFound(true); setCPhone(phone); setCName(""); }
  };
  const applyCode = (raw: string) => {
    const c = state.coupons.find(x => x.code.toLowerCase() === raw.trim().toLowerCase());
    if (!c) return setCodeErr("Coupon code not found.");
    const p = couponProblem(c, subtotal); if (p) return setCodeErr(p);
    setCodeErr(""); setApplied(c.code); setCode(c.code);
  };
  const toggleCard = (c: string) => { if (locked) return; if (applied === c) { setApplied(null); setCode(""); } else applyCode(c); };
  const saveCustomer = async () => {
    const e: typeof cErr = {}; if (!cName.trim()) e.name = "Enter the customer's name."; if (digits(cPhone).length !== 10) e.phone = "Phone must be 10 digits.";
    setCErr(e); if (Object.keys(e).length) return;
    const r = await actions.saveCustomer({ name: cName.trim(), phone: cPhone }); if (!r.ok) return setCErr({ phone: r.error });
    setCustomerId(r.value); setPhone(fmtPhone(cPhone)); setNotFound(false); setCustReqErr(""); setCustModal(false); toast(`${cName.trim()} added`);
  };
  const proceed = async () => {
    if (existing) return navigate(`/payment/${existing.id}`);
    if (!customer) {
      const msg = "Please find and select a customer (or add a new customer) before proceeding to payment.";
      setCustReqErr(msg);
      toast("Select a customer before proceeding to payment.", "error");
      customerPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setCustReqErr("");
    setProceeding(true);
    try {
      const r = await actions.createInvoice(order.id, { couponCode: applied ?? undefined, manualDiscount: bill.manualDiscount, customerId: customer.id });
      if (!r.ok) return toast(r.error, "error");
      navigate(`/payment/${r.value}`);
    } finally { setProceeding(false); }
  };
  const downloadPdf = () => {
    if (existing) {
      downloadInvoicePdf(existing, state.settings);
      return;
    }
    const tableName = order.type === "dine-in" ? state.tables.find(t => t.id === order.tableId)?.name : undefined;
    downloadDraftBillPdf({
      order,
      tableName,
      lines,
      customerName: customer?.name ?? order.customerName,
      phone: customer?.phone ?? order.phone,
      couponCode: applied,
      taxRate: state.settings.taxRate,
      bill,
    }, state.settings);
  };

  const cols: Column<(typeof lines)[number]>[] = [
    { header: "Item", cell: l => <div className="flex items-center gap-gutter-sm"><DietMark veg={l.veg} /><div><p className="font-title text-title-md text-on-surface">{l.name}</p>{l.note && <p className="font-label text-label-sm text-on-surface-variant">Note: {l.note}</p>}</div></div> },
    { header: "Qty", align: "center", cell: l => <span className="font-mono text-mono-md tabular-nums">{l.qty}</span> },
    { header: "Rate", align: "right", cell: l => <span className="font-mono text-mono-md tabular-nums text-on-surface-variant">{rupees(l.unitPrice)}</span> },
    { header: "Amount", align: "right", cell: l => <span className="font-mono text-mono-md tabular-nums">{rupees(l.qty * l.unitPrice)}</span> },
  ];

  return <>
    <TopBarSlot>
      <Pill tone="billed">{where} · Order #{order.no}</Pill>
      <Button variant="secondary" icon="arrow_back" onClick={() => navigate(order.tableId ? `/pos?table=${order.tableId}` : `/pos?order=${order.id}`)}>Edit Order</Button>
    </TopBarSlot>

    <div className="grid grid-cols-1 items-start gap-gutter-xl pb-20 lg:grid-cols-[1fr_420px] lg:pb-0">
      <section className="flex min-w-0 flex-col gap-gutter-xl">
        {existing && <Alert title={`Bill ${existing.no} is already created`}>
          This bill is finalized. Proceed to payment to collect the amount due.
        </Alert>}

        <Panel className="overflow-hidden">
          <div className="flex items-center justify-between gap-gutter-md border-b-[1.5px] border-outline-variant bg-surface-low px-gutter-lg py-gutter-md">
            <PanelHeader title="Item Summary" subtitle={`${order.type === "dine-in" ? "Dine-in" : order.type === "delivery" ? "Delivery" : "Takeaway"} · ${where} · Waiter: ${order.waiter.split(" ")[0]}`} />
            <Pill>{lines.length} {lines.length === 1 ? "item" : "items"}</Pill>
          </div>
          <DataTable columns={cols} rows={lines} rowKey={l => l.id} empty={{ icon: "receipt_long", title: "Nothing to bill", text: "Add dishes and send them to the kitchen first." }} />
        </Panel>

        <Panel className={`flex flex-col gap-gutter-lg p-gutter-lg ${custReqErr ? "!border-error" : ""}`}>
          <div ref={customerPanelRef} className="flex flex-col gap-gutter-lg">
          <PanelHeader title="Customer & Coupons" subtitle="Select or add a customer (required for billing). 1 coupon per bill."
            action={<Button variant="secondary" size="sm" icon="person_add" disabled={locked} onClick={() => { setCName(""); setCPhone(phone); setCErr({}); setCustModal(true); }}>Add new customer</Button>} />
          <form className="flex flex-col gap-gutter-sm sm:flex-row sm:items-end" onSubmit={e => { e.preventDefault(); find(); }}>
            <div className="flex-1"><InputField label="Customer phone *" icon="call" type="tel" inputMode="numeric" placeholder="Enter 10-digit customer phone..." value={phone} disabled={locked} error={custReqErr} onChange={e => { setPhone(e.target.value); setNotFound(false); setCustReqErr(""); }} /></div>
            <Button type="submit" size="lg" disabled={locked}>Find</Button>
          </form>
          </div>

          {notFound && <p className="rounded-control border-[1.5px] border-outline-variant bg-surface-low p-gutter-md font-body text-body-md text-on-surface-variant">No customer with this number. <button type="button" className="font-semibold text-primary underline" onClick={() => { setCName(""); setCErr({}); setCustModal(true); }}>Add them now</button> to apply their coupons.</p>}
          {customer && <div className="flex flex-wrap items-center justify-between gap-gutter-md rounded-card border-[1.5px] border-outline-variant bg-surface-low p-gutter-md">
            <div className="flex items-center gap-gutter-md"><Avatar name={customer.name} size={40} />
              <div><p className="font-title text-title-md text-on-surface">{customer.name}</p><p className="font-body text-body-md text-on-surface-variant">{fmtPhone(customer.phone)} · {customer.visits} visits · Total spend {rupeesShort(customer.spend)}</p></div></div>
          </div>}

          <div className="flex flex-col gap-gutter-sm">
            <p className="font-label text-label-md text-on-surface">Available coupons</p>
            {eligible.length === 0 ? <p className="font-body text-body-md text-on-surface-variant">No coupon fits this bill{customer ? "" : " (find a customer to see personal ones)"}.</p>
              : <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
                {eligible.map(c => { const on = applied === c.code; return <button key={c.id} type="button" disabled={locked} aria-pressed={on} onClick={() => toggleCard(c.code)}
                  className={`flex flex-col gap-gutter-xs rounded-card border-[1.5px] p-gutter-md text-left disabled:opacity-60 ${on ? "border-primary bg-secondary-container/40" : "border-outline-variant bg-surface-lowest hover:border-primary"}`}>
                  <div className="flex items-center justify-between gap-gutter-sm"><span className={`font-mono text-mono-md font-semibold ${on ? "text-primary" : "text-on-surface"}`}>{c.code}</span>{on ? <Pill className="!bg-primary !text-on-primary">Applied</Pill> : <Pill>General</Pill>}</div>
                  <p className="font-body text-body-md text-on-surface">{c.type === "flat" ? `Flat ${rupeesShort(c.value)} off` : `${c.value}% off${c.maxDiscount ? ` up to ${rupeesShort(c.maxDiscount)}` : ""}`}</p>
                  <p className="font-label text-label-sm text-on-surface-variant">Min order {rupeesShort(c.minOrder)} · Valid till {fmtDate(c.validTo)}</p>
                </button>; })}
              </div>}
          </div>

          <div className="grid grid-cols-1 gap-gutter-md border-t border-outline-variant pt-gutter-sm sm:grid-cols-2">
            <form className="flex flex-col gap-gutter-xs" onSubmit={e => { e.preventDefault(); applyCode(code); }}>
              <label htmlFor="coupon-code" className="font-label text-label-md text-on-surface">Coupon code</label>
              <div className="flex gap-gutter-xs">
                <input id="coupon-code" value={code} disabled={locked} onChange={e => { setCode(e.target.value.toUpperCase()); setCodeErr(""); }} placeholder="Enter code" className="min-h-11 min-w-0 flex-1 rounded-control border-[1.5px] border-outline-variant bg-surface-lowest px-gutter-md font-mono text-mono-md uppercase outline-none focus:border-primary" />
                <Button type="submit" variant="outline" disabled={locked || !code.trim()}>Apply</Button>
              </div>
              {codeErr && <p role="alert" className="font-label text-label-sm text-error">{codeErr}</p>}
            </form>
            <InputField label="Manual discount (₹)" type="number" min={0} value={locked ? String(existing!.manualDiscount / 100) : manual} disabled={locked} onChange={e => setManual(e.target.value)} />
          </div>
        </Panel>
      </section>

      <Panel as="aside" className="flex flex-col gap-gutter-lg p-gutter-lg lg:sticky lg:top-24">
        <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-md"><h2 className="font-headline text-headline-md text-on-surface">Bill Summary</h2><span className="font-mono text-mono-sm text-on-surface-variant">{existing?.no ?? "Draft"}</span></div>
        <BillRows bill={bill} taxRate={state.settings.taxRate} itemCount={lines.length} couponCode={existing ? existing.couponCode : applied} />
        <div className="flex items-center justify-between border-t-[1.5px] border-outline-variant pt-gutter-md"><span className="font-headline text-title-lg">Total Payable</span><span className="font-mono text-headline-lg font-bold tabular-nums">{rupees(bill.grandTotal)}</span></div>
        <div className="flex flex-col gap-gutter-sm">
          <Button size="lg" full iconRight="arrow_forward" loading={proceeding} disabled={!lines.length} onClick={proceed}>{existing ? "Go to Payment" : proceeding ? "Creating Bill…" : "Proceed to Payment"}</Button>
          {!existing && !customer && <p className="text-center font-label text-label-sm text-error">Customer is required to proceed to payment.</p>}
          <Button variant="secondary" full icon="download" disabled={!lines.length} onClick={downloadPdf}>{existing ? "Download Invoice PDF" : "Download Draft PDF"}</Button>
          <Button variant="secondary" full icon="print" onClick={() => window.print()}>Print Draft Bill</Button>
        </div>
      </Panel>
    </div>

    <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-gutter-md border-t-[1.5px] border-outline-variant bg-surface-lowest px-gutter-lg py-gutter-md lg:hidden print:hidden">
      <div><p className="font-label text-label-sm text-on-surface-variant">Total Payable</p><p className="font-mono text-title-lg font-bold tabular-nums">{rupees(bill.grandTotal)}</p></div>
      <Button iconRight="arrow_forward" loading={proceeding} disabled={!lines.length} onClick={proceed}>Payment</Button>
    </div>

    <Modal open={custModal} title="Add new customer" onClose={() => setCustModal(false)} confirmLabel="Save customer" onConfirm={saveCustomer}>
      <InputField label="Full name" placeholder="e.g. Karthik Rao" value={cName} onChange={e => setCName(e.target.value)} error={cErr.name} autoFocus />
      <InputField label="Phone number" type="tel" inputMode="numeric" placeholder="98450 67890" value={cPhone} onChange={e => setCPhone(e.target.value)} error={cErr.phone} />
    </Modal>
  </>;
}
