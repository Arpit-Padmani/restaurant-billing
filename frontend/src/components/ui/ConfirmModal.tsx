import type { ReactNode } from "react";
import { Modal } from "./Modal";

/** Destructive-action confirmation. Pass `error` to show why an action was refused. */
export function ConfirmModal({ open, title, children, confirmLabel = "Delete", error, onClose, onConfirm }: { open: boolean; title: string; children: ReactNode; confirmLabel?: string; error?: string; onClose: () => void; onConfirm: () => void | Promise<unknown> }) {
  return <Modal open={open} title={title} onClose={onClose} confirmLabel={confirmLabel} danger onConfirm={onConfirm}>
    <div className="font-body text-body-md text-on-surface-variant">{children}</div>
    {error && <p role="alert" className="rounded-control border-[1.5px] border-error bg-error-container p-gutter-md font-label text-label-md text-on-error-container">{error}</p>}
  </Modal>;
}
