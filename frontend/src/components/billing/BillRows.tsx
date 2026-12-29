import { rupees } from "../../lib/format";

type B = { subtotal: number; couponDiscount: number; manualDiscount: number; cgst: number; sgst: number; roundOff: number; grandTotal: number };

/** Subtotal -> total breakdown. `itemCount` and `couponCode` only change the labels. */
export function BillRows({ bill, taxRate, itemCount, couponCode }: { bill: B; taxRate: number; itemCount: number; couponCode?: string | null }) {
  const taxable = bill.subtotal - bill.couponDiscount - bill.manualDiscount;
  const Row = ({ k, v, tone = "" }: { k: string; v: string; tone?: string }) => <div className="flex items-center justify-between"><dt className={`font-body text-body-md ${tone || "text-on-surface-variant"}`}>{k}</dt><dd className={`font-mono text-mono-md tabular-nums ${tone || "text-on-surface"}`}>{v}</dd></div>;
  return <dl className="flex flex-col gap-gutter-sm">
    <Row k={`Subtotal (${itemCount} ${itemCount === 1 ? "item" : "items"})`} v={rupees(bill.subtotal)} />
    <Row k={couponCode ? `Coupon (${couponCode})` : "Coupon"} v={bill.couponDiscount ? `−${rupees(bill.couponDiscount)}` : rupees(0)} tone={bill.couponDiscount ? "text-primary" : ""} />
    <Row k="Manual discount" v={bill.manualDiscount ? `−${rupees(bill.manualDiscount)}` : rupees(0)} />
    <div className="border-t border-outline-variant/60 pt-gutter-xs"><Row k="Taxable value" v={rupees(taxable)} /></div>
    <Row k={`CGST (${taxRate / 2}%)`} v={rupees(bill.cgst)} />
    <Row k={`SGST (${taxRate / 2}%)`} v={rupees(bill.sgst)} />
    <Row k="Round-off" v={`${bill.roundOff < 0 ? "−" : ""}${rupees(Math.abs(bill.roundOff))}`} />
  </dl>;
}
