import { useEffect, useState } from "react";
import type { Invoice } from "../../data/types";
import { Modal } from "../ui/Modal";
import { TextareaField } from "../ui/InputField";

/** Voiding needs a reason (spec 5.6). The caller does the actual void with the reason. */
export function VoidInvoiceModal({ invoice, onClose, onConfirm }: { invoice: Invoice | null; onClose: () => void; onConfirm: (reason: string) => void }) {
  const [reason, setReason] = useState(""); const [err, setErr] = useState("");
  useEffect(() => { setReason(""); setErr(""); }, [invoice?.id]);
  return <Modal open={!!invoice} title="Void this bill?" onClose={onClose} confirmLabel="Void bill" danger onConfirm={() => reason.trim() ? onConfirm(reason.trim()) : setErr("Enter a reason for voiding.")}>
    <p className="font-body text-body-md text-on-surface-variant">{invoice?.no} will be kept for the records but marked void. Its coupon use is given back and the order reopens so it can be billed again.</p>
    <TextareaField label="Reason" value={reason} onChange={e => { setReason(e.target.value); setErr(""); }} error={err} placeholder="e.g. Duplicate bill entry" />
  </Modal>;
}
