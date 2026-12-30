import { useEffect } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useAppData } from "../data/AppData";
import { fmtDateTime, rupees } from "../lib/format";
import { downloadInvoicePdf } from "../lib/invoicePdf";
import { Alert } from "../components/ui/Alert";
import { Button } from "../components/ui/Button";
import { TopBarSlot } from "../components/layout/TopBar";

export function Receipt() {
  const { invoiceId } = useParams(); const [q] = useSearchParams(); const { state } = useAppData();
  const inv = state.invoices.find(i => i.id === invoiceId); const s = state.settings;
  useEffect(() => { if (inv && q.get("print") === "1") { const t = setTimeout(() => window.print(), 300); return () => clearTimeout(t); } }, [inv?.id, q]);
  if (!inv) return <Alert title="Receipt not found"><Link className="underline" to="/invoices">Back to bills</Link></Alert>;
  const paid = inv.payments.reduce((t, p) => t + p.amount, 0); const taxable = inv.subtotal - inv.couponDiscount - inv.manualDiscount;
  const R = ({ k, v, b }: { k: string; v: string; b?: boolean }) => <div className={`flex justify-between ${b ? "font-bold" : ""}`}><span>{k}</span><span>{v}</span></div>;
  const hr = <div className="my-2 border-t border-dashed border-black" />;
  return <>
    <style>{`@page{size:80mm auto;margin:0}@media print{body{background:#fff!important}main{padding:0!important}}`}</style>
    <TopBarSlot><Button icon="download" onClick={() => downloadInvoicePdf(inv, s)}>Download PDF</Button><Button variant="secondary" icon="print" onClick={() => window.print()}>Print</Button>{inv.status === "unpaid" || inv.status === "partial" ? <Link to={`/payment/${inv.id}`}><Button variant="secondary">Collect payment</Button></Link> : null}<Link to="/tables"><Button variant="secondary">Done</Button></Link></TopBarSlot>
    <div className="mx-auto flex max-w-[340px] flex-col gap-gutter-md">
      {inv.status === "void" && <Alert title="VOID">{inv.voidReason}</Alert>}
      {inv.status !== "void" && inv.status !== "paid" && <Alert title="Payment pending">Balance {rupees(inv.grandTotal - paid)}</Alert>}
      <div className="bg-white p-4 font-mono text-[12px] leading-5 text-black shadow-sm print:p-2 print:shadow-none" style={{ width: "80mm", maxWidth: "100%" }}>
        <div className="text-center"><p className="text-[15px] font-bold">{s.name}</p><p>{s.address}</p><p>Ph {s.phone}</p><p>GSTIN {s.gstin}</p></div>
        {hr}
        <R k="Bill" v={inv.no} /><R k="Date" v={fmtDateTime(inv.createdAt)} /><R k={inv.typeLabel} v={inv.tableName ?? ""} />
        {inv.customerName && <R k="Customer" v={inv.customerName} />}
        {hr}
        {inv.lines.map((l, i) => <div key={i} className="mb-1"><div>{l.name}</div><R k={`  ${l.qty} x ${rupees(l.unitPrice)}`} v={rupees(l.qty * l.unitPrice)} /></div>)}
        {hr}
        <R k="Subtotal" v={rupees(inv.subtotal)} />
        {inv.couponDiscount > 0 && <R k={`Coupon ${inv.couponCode ?? ""}`} v={`-${rupees(inv.couponDiscount)}`} />}
        {inv.manualDiscount > 0 && <R k="Discount" v={`-${rupees(inv.manualDiscount)}`} />}
        <R k="Taxable" v={rupees(taxable)} /><R k={`CGST ${inv.taxRate / 2}%`} v={rupees(inv.cgst)} /><R k={`SGST ${inv.taxRate / 2}%`} v={rupees(inv.sgst)} />
        {inv.roundOff !== 0 && <R k="Round off" v={rupees(inv.roundOff)} />}
        {hr}<div className="text-[14px]"><R k="TOTAL" v={rupees(inv.grandTotal)} b /></div>{hr}
        {inv.payments.map((p, i) => <R key={i} k={`Paid ${p.mode.toUpperCase()}`} v={rupees(p.amount)} />)}
        {inv.status === "void" && <p className="mt-2 text-center font-bold">*** VOID ***</p>}
        <p className="mt-3 text-center">Thank you! Visit again.</p>
      </div>
    </div>
  </>;
}
