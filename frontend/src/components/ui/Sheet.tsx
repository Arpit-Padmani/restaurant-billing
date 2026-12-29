import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { IconButton } from "./Button";

/** Bottom sheet for small screens (e.g. the mobile cart). */
export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [open, onClose]);
  if (!open) return null;
  return createPortal(<div className="fixed inset-0 z-50 flex items-end bg-on-background/40 lg:hidden print:hidden" onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <div role="dialog" aria-modal="true" aria-label={title} className="flex max-h-[88vh] w-full flex-col gap-gutter-md overflow-y-auto rounded-t-card border-[1.5px] border-outline-variant bg-surface-lowest p-gutter-lg text-on-surface">
      <div className="flex items-center justify-between"><h2 className="font-headline text-headline-md">{title}</h2><IconButton icon="close" label="Close" onClick={onClose} /></div>
      {children}
    </div></div>, document.body);
}
