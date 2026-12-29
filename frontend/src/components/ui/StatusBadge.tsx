export type TableStatus = "free" | "open" | "billed";
export const statusMeta: Record<TableStatus, { label: string; badge: string; dot: string; border: string }> = {
  free: { label: "Free", badge: "bg-status-free-bg text-on-status-free-bg border-status-free/30", dot: "bg-status-free", border: "border-status-free" },
  open: { label: "Occupied", badge: "bg-status-occupied-bg text-on-status-occupied-bg border-status-occupied/30", dot: "bg-status-occupied", border: "border-status-occupied" },
  billed: { label: "Billed", badge: "bg-status-billed-bg text-on-status-billed-bg border-status-billed/30", dot: "bg-status-billed", border: "border-status-billed" },
};

/** Colour + dot + text label, so status never relies on colour alone. */
export function StatusBadge({ status, text, bordered = true }: { status: TableStatus; text?: string; bordered?: boolean }) {
  const m = statusMeta[status];
  return <span role="status" className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-label text-label-sm ${bordered ? "border" : ""} ${m.badge}`}>
    <span className={`h-2 w-2 rounded-full ${m.dot}`} aria-hidden="true" />{text ?? m.label}
  </span>;
}
