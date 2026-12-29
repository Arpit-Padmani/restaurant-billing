import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Icon } from "./Icon";

type Toast = { id: number; text: string; tone: "ok" | "error" };
const ToastContext = createContext<(text: string, tone?: "ok" | "error") => void>(() => {});
let n = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: "ok" | "error" = "ok") => {
    const id = ++n; setItems(l => [...l, { id, text, tone }]); setTimeout(() => setItems(l => l.filter(t => t.id !== id)), 3500);
  }, []);
  return <ToastContext.Provider value={push}>
    {children}
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-gutter-sm px-gutter-lg lg:bottom-gutter-xl print:hidden" role="status" aria-live="polite">
      {items.map(t => <div key={t.id} className={`pointer-events-auto flex items-center gap-gutter-sm rounded-control px-gutter-lg py-gutter-md font-label text-label-lg shadow-lg ${t.tone === "ok" ? "bg-inverse-surface text-inverse-on-surface" : "bg-error text-on-error"}`}>
        <Icon name={t.tone === "ok" ? "check_circle" : "error"} size={18} />{t.text}</div>)}
    </div>
  </ToastContext.Provider>;
}
export const useToast = () => useContext(ToastContext);
