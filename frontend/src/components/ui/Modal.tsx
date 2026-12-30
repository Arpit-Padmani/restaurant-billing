import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button, IconButton } from "./Button";

type Props = {
  open: boolean; title: string; onClose: () => void; children: ReactNode; confirmLabel: string; onConfirm: () => void | Promise<unknown>;
  confirmDisabled?: boolean; danger?: boolean; hideConfirm?: boolean; wide?: boolean; cancelLabel?: string;
};

/** Dialog with title, body and Cancel / confirm footer. Automatically shows a spinner during async `onConfirm`. */
export function Modal({ open, title, onClose, children, confirmLabel, onConfirm, confirmDisabled, danger, hideConfirm, wide, cancelLabel = "Cancel" }: Props) {
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => {
    if (!open) { setSubmitting(false); return; }
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !submitting && onClose();
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, submitting]);
  if (!open) return null;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const res = onConfirm();
    if (res && typeof (res as Promise<unknown>).then === "function") {
      setSubmitting(true);
      try { await res; } finally { setSubmitting(false); }
    }
  };
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-on-background/40 p-gutter-lg print:hidden" onMouseDown={e => e.target === e.currentTarget && !submitting && onClose()}>
      <form role="dialog" aria-modal="true" aria-label={title} noValidate onSubmit={submit}
        className={`flex max-h-[90vh] w-full ${wide ? "max-w-xl" : "max-w-md"} flex-col gap-gutter-lg overflow-y-auto rounded-card border-[1.5px] border-outline-variant bg-surface-lowest p-gutter-xl text-on-surface`}>
        <div className="flex items-center justify-between"><h2 className="font-headline text-headline-md">{title}</h2><IconButton icon="close" label="Close dialog" disabled={submitting} onClick={onClose} /></div>
        <div className="flex flex-col gap-gutter-md">{children}</div>
        <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm">
          <Button variant="secondary" disabled={submitting} onClick={onClose}>{cancelLabel}</Button>
          {!hideConfirm && <Button type="submit" variant={danger ? "danger" : "primary"} loading={submitting} disabled={confirmDisabled}>{confirmLabel}</Button>}
        </div>
      </form>
    </div>, document.body);
}
