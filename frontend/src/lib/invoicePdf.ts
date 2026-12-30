import { jsPDF } from "jspdf";
import type { Invoice, Order, OrderLine, Settings } from "../data/types";
import { fmtDateTimeLong, fmtPhone } from "./format";

export type PdfInvoiceData = {
  no: string;
  isDraft?: boolean;
  createdAt: string;
  typeLabel: string;
  tableName?: string;
  orderNo?: number;
  customerName?: string;
  phone?: string;
  lines: { name: string; qty: number; unitPrice: number; note?: string; veg?: boolean }[];
  subtotal: number;
  couponCode?: string | null;
  couponDiscount: number;
  manualDiscount: number;
  taxRate: number;
  cgst: number;
  sgst: number;
  roundOff: number;
  grandTotal: number;
  status: "paid" | "partial" | "unpaid" | "void" | "draft";
  voidReason?: string;
  payments: { mode: string; amount: number; reference?: string; paidAt?: string }[];
};

/** ASCII-safe Indian rupee formatter for standard PDF built-in fonts. */
const pdfMoney = (paise: number) => {
  const sign = paise < 0 ? "-" : "";
  const formatted = (Math.abs(paise) / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${sign}Rs. ${formatted}`;
};

const safeFilename = (billNo: string) =>
  `${billNo.replace(/[^a-zA-Z0-9_-]/g, "_") || "invoice"}.pdf`;

const STATUS_STYLE: Record<
  PdfInvoiceData["status"],
  { label: string; bg: [number, number, number]; fg: [number, number, number] }
> = {
  paid: { label: "PAID", bg: [220, 252, 231], fg: [20, 83, 45] },
  partial: { label: "PART PAID", bg: [219, 234, 254], fg: [30, 58, 138] },
  unpaid: { label: "UNPAID", bg: [254, 243, 199], fg: [120, 53, 15] },
  void: { label: "VOID", bg: [255, 218, 214], fg: [147, 0, 10] },
  draft: { label: "DRAFT", bg: [231, 233, 230], fg: [64, 73, 64] },
};

const PRIMARY: [number, number, number] = [0, 76, 34]; // #004c22
const ACCENT: [number, number, number] = [22, 101, 52]; // #166534
const INK: [number, number, number] = [25, 28, 27]; // #191c1b
const MUTED: [number, number, number] = [64, 73, 64]; // #404940
const BORDER: [number, number, number] = [191, 201, 189]; // #bfc9bd
const SURFACE_LOW: [number, number, number] = [242, 244, 241]; // #f2f4f1
const SURFACE_ALT: [number, number, number] = [248, 250, 247]; // #f8faf7

export function buildInvoicePdfDoc(data: PdfInvoiceData, settings: Settings): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = 210;
  const pageH = 297;
  const margin = 16;
  const contentW = pageW - margin * 2; // 178 mm
  const rightX = pageW - margin;

  // Top brand accent strip
  doc.setFillColor(...ACCENT);
  doc.rect(0, 0, pageW, 5, "F");

  // Restaurant header (left)
  let y = 16;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(19);
  doc.setTextColor(...PRIMARY);
  doc.text(settings.name || "Restaurant", margin, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  y += 5.5;
  if (settings.branch) {
    doc.text(settings.branch, margin, y);
    y += 4.2;
  }
  if (settings.address) {
    const addrLines = doc.splitTextToSize(settings.address, 95) as string[];
    doc.text(addrLines, margin, y);
    y += addrLines.length * 4.2;
  }
  if (settings.phone) {
    doc.text(`Ph: ${settings.phone}`, margin, y);
    y += 4.2;
  }
  if (settings.gstin) {
    doc.setFont("helvetica", "bold");
    doc.text(`GSTIN: ${settings.gstin}`, margin, y);
    doc.setFont("helvetica", "normal");
    y += 4.2;
  }

  // Invoice heading & status badge (right)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(...INK);
  doc.text(data.isDraft ? "DRAFT BILL" : "TAX INVOICE", rightX, 16, { align: "right" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(...MUTED);
  doc.text(data.no, rightX, 22, { align: "right" });

  const badge = STATUS_STYLE[data.status];
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  const badgeTextW = doc.getTextWidth(badge.label);
  const badgeW = Math.max(20, badgeTextW + 8);
  const badgeH = 6;
  const badgeX = rightX - badgeW;
  const badgeY = 25;
  doc.setFillColor(...badge.bg);
  doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 1.5, 1.5, "F");
  doc.setTextColor(...badge.fg);
  doc.text(badge.label, badgeX + badgeW / 2, badgeY + 4.1, { align: "center" });

  y = Math.max(y, badgeY + badgeH) + 5;

  // Divider
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.35);
  doc.line(margin, y, rightX, y);
  y += 6;

  // Metadata box
  const metaRowsLeft: [string, string][] = [
    ["Bill No", data.no],
    ["Date & Time", fmtDateTimeLong(data.createdAt)],
    ["Order Type", data.tableName ? `${data.typeLabel} - ${data.tableName}` : data.typeLabel],
  ];
  if (data.orderNo) metaRowsLeft.splice(1, 0, ["Order No", `#${data.orderNo}`]);

  const metaRowsRight: [string, string][] = [
    ["Customer", data.customerName?.trim() || "Walk-in Customer"],
  ];
  if (data.phone) metaRowsRight.push(["Phone", fmtPhone(data.phone)]);
  if (settings.upiId && (data.status === "unpaid" || data.status === "partial" || data.status === "draft")) {
    metaRowsRight.push(["UPI ID", settings.upiId]);
  }

  const metaLineCount = Math.max(metaRowsLeft.length, metaRowsRight.length);
  const metaBoxH = 8 + metaLineCount * 5.2;
  doc.setFillColor(...SURFACE_LOW);
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.25);
  doc.roundedRect(margin, y, contentW, metaBoxH, 2, 2, "FD");

  const renderMetaCol = (rows: [string, string][], startX: number, labelW: number, valMaxW: number) => {
    let my = y + 6.5;
    for (const [k, v] of rows) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(...MUTED);
      doc.text(`${k}:`, startX, my);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.8);
      doc.setTextColor(...INK);
      const valText = doc.splitTextToSize(v, valMaxW) as string[];
      doc.text(valText[0] ?? "", startX + labelW, my);
      my += 5.2;
    }
  };

  renderMetaCol(metaRowsLeft, margin + 4, 24, 58);
  renderMetaCol(metaRowsRight, margin + contentW / 2 + 4, 20, 62);
  y += metaBoxH + 6;

  // Void alert banner
  if (data.status === "void") {
    const voidText = `Reason: ${data.voidReason || "Invoice voided"}`;
    const voidLines = doc.splitTextToSize(voidText, contentW - 10) as string[];
    const voidH = 8 + voidLines.length * 4.2;
    doc.setFillColor(255, 218, 214);
    doc.setDrawColor(186, 26, 26);
    doc.setLineWidth(0.3);
    doc.roundedRect(margin, y, contentW, voidH, 1.5, 1.5, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.8);
    doc.setTextColor(147, 0, 10);
    doc.text("THIS INVOICE HAS BEEN VOIDED", margin + 4, y + 5.2);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.text(voidLines, margin + 4, y + 9.4);
    y += voidH + 5;
  }

  // Item table layout
  const colX = {
    idx: margin,
    name: margin + 10,
    qty: margin + 98,
    rate: margin + 116,
    amt: margin + 146,
  };
  const colW = {
    idx: 10,
    name: 88,
    qty: 18,
    rate: 30,
    amt: 32,
  };

  const drawTableHeader = (topY: number) => {
    doc.setFillColor(...PRIMARY);
    doc.rect(margin, topY, contentW, 8, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(255, 255, 255);
    doc.text("#", colX.idx + 3, topY + 5.3);
    doc.text("ITEM DESCRIPTION", colX.name + 2, topY + 5.3);
    doc.text("QTY", colX.qty + colW.qty / 2, topY + 5.3, { align: "center" });
    doc.text("RATE", colX.rate + colW.rate - 2, topY + 5.3, { align: "right" });
    doc.text("AMOUNT", colX.amt + colW.amt - 3, topY + 5.3, { align: "right" });
    return topY + 8;
  };

  y = drawTableHeader(y);

  const drawWatermark = () => {
    if (data.status !== "void") return;
    doc.saveGraphicsState();
    doc.setGState(doc.GState({ opacity: 0.14 }));
    doc.setFont("helvetica", "bold");
    doc.setFontSize(80);
    doc.setTextColor(186, 26, 26);
    doc.text("VOID", pageW / 2, pageH / 2 + 12, { align: "center", angle: 35 });
    doc.restoreGraphicsState();
  };

  // Item rows
  data.lines.forEach((line, i) => {
    const nameLines = doc.splitTextToSize(line.name, colW.name - 4) as string[];
    const noteLines = line.note
      ? (doc.splitTextToSize(`Note: ${line.note}`, colW.name - 4) as string[])
      : [];
    const rowH = Math.max(8.5, 4.5 + nameLines.length * 4.2 + noteLines.length * 3.6);

    if (y + rowH > pageH - 42) {
      drawWatermark();
      doc.addPage();
      doc.setFillColor(...ACCENT);
      doc.rect(0, 0, pageW, 5, "F");
      y = drawTableHeader(14);
    }

    if (i % 2 === 1) {
      doc.setFillColor(...SURFACE_ALT);
      doc.rect(margin, y, contentW, rowH, "F");
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.8);
    doc.setTextColor(...MUTED);
    doc.text(String(i + 1), colX.idx + 3, y + 5.2);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...INK);
    doc.text(nameLines, colX.name + 2, y + 5.2);

    if (noteLines.length) {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(7.6);
      doc.setTextColor(...MUTED);
      doc.text(noteLines, colX.name + 2, y + 5.2 + nameLines.length * 4.1);
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...INK);
    doc.text(String(line.qty), colX.qty + colW.qty / 2, y + 5.2, { align: "center" });
    doc.setTextColor(...MUTED);
    doc.text(pdfMoney(line.unitPrice), colX.rate + colW.rate - 2, y + 5.2, { align: "right" });
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...INK);
    doc.text(pdfMoney(line.qty * line.unitPrice), colX.amt + colW.amt - 3, y + 5.2, { align: "right" });

    doc.setDrawColor(225, 229, 224);
    doc.setLineWidth(0.2);
    doc.line(margin, y + rowH, rightX, y + rowH);
    y += rowH;
  });

  if (data.lines.length === 0) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    doc.text("No items", margin + 4, y + 6);
    y += 10;
  }

  y += 6;

  // Ensure summary block fits on current page
  const taxable = data.subtotal - data.couponDiscount - data.manualDiscount;
  const totalItems = data.lines.reduce((t, l) => t + l.qty, 0);
  const summaryLines: { label: string; value: string; muted?: boolean }[] = [
    { label: `Subtotal (${totalItems} ${totalItems === 1 ? "item" : "items"})`, value: pdfMoney(data.subtotal) },
  ];
  if (data.couponDiscount > 0) {
    summaryLines.push({
      label: data.couponCode ? `Coupon (${data.couponCode})` : "Coupon discount",
      value: pdfMoney(-data.couponDiscount),
    });
  }
  if (data.manualDiscount > 0) {
    summaryLines.push({ label: "Manual discount", value: pdfMoney(-data.manualDiscount) });
  }
  summaryLines.push({ label: "Taxable value", value: pdfMoney(taxable) });
  summaryLines.push({ label: `CGST (${data.taxRate / 2}%)`, value: pdfMoney(data.cgst), muted: true });
  summaryLines.push({ label: `SGST (${data.taxRate / 2}%)`, value: pdfMoney(data.sgst), muted: true });
  if (data.roundOff !== 0) {
    summaryLines.push({ label: "Round-off", value: pdfMoney(data.roundOff), muted: true });
  }

  const summaryH = 16 + summaryLines.length * 5.6;
  const paidTotal = data.payments.reduce((t, p) => t + p.amount, 0);
  const showPayTotal = data.payments.length > 0 && data.status !== "void";
  const payBoxH = Math.max(28, 17 + Math.max(1, data.payments.length) * 5.2 + (showPayTotal ? 6 : 0));
  const blockH = Math.max(summaryH, payBoxH);

  if (y + blockH + 22 > pageH) {
    drawWatermark();
    doc.addPage();
    doc.setFillColor(...ACCENT);
    doc.rect(0, 0, pageW, 5, "F");
    y = 16;
  }

  // Left: Payment details box
  const leftW = 86;
  doc.setFillColor(...SURFACE_LOW);
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.25);
  doc.roundedRect(margin, y, leftW, payBoxH, 2, 2, "FD");

  let py = y + 6.5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...PRIMARY);
  doc.text("PAYMENT DETAILS", margin + 4, py);
  py += 5.5;

  if (data.payments.length === 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    doc.text(data.isDraft ? "Payment not yet collected (draft bill)." : "No payments recorded yet.", margin + 4, py);
  } else {
    for (const p of data.payments) {
      const modeLabel = p.mode.toUpperCase() + (p.reference ? ` (${p.reference})` : "");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.4);
      doc.setTextColor(...INK);
      const clipped = doc.splitTextToSize(modeLabel, 50) as string[];
      doc.text(clipped[0] ?? p.mode.toUpperCase(), margin + 4, py);
      doc.setFont("helvetica", "bold");
      doc.text(pdfMoney(p.amount), margin + leftW - 4, py, { align: "right" });
      py += 5.2;
    }
    if (data.status !== "void") {
      const balance = Math.max(0, data.grandTotal - paidTotal);
      doc.setDrawColor(...BORDER);
      doc.line(margin + 4, py - 2.2, margin + leftW - 4, py - 2.2);
      py += 2.2;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.4);
      doc.setTextColor(...(balance > 0 ? [120, 53, 15] : PRIMARY) as [number, number, number]);
      doc.text(balance > 0 ? "Balance Due" : "Total Paid", margin + 4, py);
      doc.text(pdfMoney(balance > 0 ? balance : paidTotal), margin + leftW - 4, py, { align: "right" });
    }
  }

  // Right: Totals box
  const sumW = 84;
  const sumX = rightX - sumW;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.25);
  doc.roundedRect(sumX, y, sumW, summaryH, 2, 2, "FD");

  let sy = y + 6.5;
  for (const row of summaryLines) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.7);
    doc.setTextColor(...(row.muted ? MUTED : INK));
    doc.text(row.label, sumX + 4, sy);
    doc.setFont("helvetica", row.muted ? "normal" : "bold");
    doc.text(row.value, sumX + sumW - 4, sy, { align: "right" });
    sy += 5.6;
  }

  // Grand total bar
  const gtY = y + summaryH - 10;
  doc.setFillColor(...PRIMARY);
  doc.roundedRect(sumX, gtY, sumW, 10, 1.5, 1.5, "F");
  doc.rect(sumX, gtY, sumW, 3, "F"); // square top corners to join box cleanly
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.2);
  doc.setTextColor(255, 255, 255);
  doc.text("GRAND TOTAL", sumX + 4, gtY + 6.5);
  doc.text(pdfMoney(data.grandTotal), sumX + sumW - 4, gtY + 6.5, { align: "right" });

  // Watermark over void invoices (placed softly behind footer)
  drawWatermark();

  // Footer
  const footerY = Math.max(y + blockH + 14, pageH - 22);
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.25);
  doc.line(margin, footerY, rightX, footerY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...PRIMARY);
  doc.text("Thank you! Visit again.", pageW / 2, footerY + 5.5, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.8);
  doc.setTextColor(...MUTED);
  doc.text(
    data.isDraft
      ? "Draft bill preview - not a final tax invoice."
      : "This is a computer-generated tax invoice.",
    pageW / 2,
    footerY + 10,
    { align: "center" },
  );

  return doc;
}

export function downloadInvoicePdf(inv: Invoice, settings: Settings) {
  const doc = buildInvoicePdfDoc(
    {
      no: inv.no,
      createdAt: inv.createdAt,
      typeLabel: inv.typeLabel,
      tableName: inv.tableName,
      orderNo: inv.orderNo,
      customerName: inv.customerName,
      phone: inv.phone,
      lines: inv.lines.map((l) => ({
        name: l.name,
        qty: l.qty,
        unitPrice: l.unitPrice,
        note: l.note,
        veg: l.veg,
      })),
      subtotal: inv.subtotal,
      couponCode: inv.couponCode,
      couponDiscount: inv.couponDiscount,
      manualDiscount: inv.manualDiscount,
      taxRate: inv.taxRate,
      cgst: inv.cgst,
      sgst: inv.sgst,
      roundOff: inv.roundOff,
      grandTotal: inv.grandTotal,
      status: inv.status,
      voidReason: inv.voidReason,
      payments: inv.payments.map((p) => ({
        mode: p.mode,
        amount: p.amount,
        reference: p.reference,
        paidAt: p.paidAt,
      })),
    },
    settings,
  );
  doc.save(safeFilename(inv.no));
}

export function downloadDraftBillPdf(
  params: {
    order: Order;
    tableName?: string;
    lines: OrderLine[];
    customerName?: string;
    phone?: string;
    couponCode?: string | null;
    taxRate: number;
    bill: {
      subtotal: number;
      couponDiscount: number;
      manualDiscount: number;
      cgst: number;
      sgst: number;
      roundOff: number;
      grandTotal: number;
    };
  },
  settings: Settings,
) {
  const { order, tableName, lines, customerName, phone, couponCode, taxRate, bill } = params;
  const typeLabel =
    order.type === "dine-in" ? "Dine-in" : order.type === "delivery" ? "Delivery" : "Takeaway";
  const no = `DRAFT-${order.no}`;
  const doc = buildInvoicePdfDoc(
    {
      no,
      isDraft: true,
      createdAt: new Date().toISOString(),
      typeLabel,
      tableName,
      orderNo: order.no,
      customerName: customerName ?? order.customerName,
      phone: phone ?? order.phone,
      lines: lines.map((l) => ({
        name: l.name,
        qty: l.qty,
        unitPrice: l.unitPrice,
        note: l.note,
        veg: l.veg,
      })),
      subtotal: bill.subtotal,
      couponCode,
      couponDiscount: bill.couponDiscount,
      manualDiscount: bill.manualDiscount,
      taxRate,
      cgst: bill.cgst,
      sgst: bill.sgst,
      roundOff: bill.roundOff,
      grandTotal: bill.grandTotal,
      status: "draft",
      payments: [],
    },
    settings,
  );
  doc.save(safeFilename(no));
}
