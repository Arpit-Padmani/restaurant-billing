import { Button, IconButton } from "../ui/Button";
import { StatusBadge, statusMeta } from "../ui/StatusBadge";
import type { Table } from "../../api/client";
import { money } from "../../api/client";

type Props = { table: Table; onStart: (t: Table) => void; onOpen: (t: Table) => void; onPay: (t: Table) => void; onEdit: (t: Table) => void; onHistory: (t: Table) => void; canEdit: boolean };

export function TableCard({ table, onStart, onOpen, onPay, onEdit, onHistory, canEdit }: Props) {
  const m = statusMeta[table.status];
  return <article className={`flex h-full flex-col justify-between gap-gutter-md rounded-card border-[1.5px] bg-surface-lowest p-gutter-lg ${m.border}`}>
    <header className="flex items-start justify-between gap-gutter-sm">
      <div>
        <h2 className="font-headline text-headline-md text-on-surface">{table.name}</h2>
        <p className="font-body text-body-md text-on-surface-variant">{table.capacity} Seats{table.zone ? ` · ${table.zone}` : ""}</p>
      </div>
      <StatusBadge status={table.status} />
    </header>
    {table.status !== "free" && <div className="flex items-center justify-between">
      <span className="font-label text-label-md text-on-surface-variant">{table.status === "billed" ? table.invoice_no : `Order #${table.order_no}`}{table.minutes !== undefined && ` · ${table.minutes}m`}</span>
      {table.amount !== undefined && <span className="font-mono text-mono-md tabular-nums text-on-surface">{money(table.amount)}</span>}
    </div>}
    <footer className="flex items-center justify-between gap-gutter-sm border-t border-outline-variant/50 pt-gutter-sm">
      {table.status === "free" && <Button variant="secondary" className="flex-1 bg-surface-low" onClick={() => onStart(table)}>Start order</Button>}
      {table.status === "open" && <Button className="flex-1" onClick={() => onOpen(table)}>Open order</Button>}
      {table.status === "billed" && <Button variant="billed" className="flex-1" onClick={() => onPay(table)}>Collect payment</Button>}
      <IconButton icon="history" label={`Order history for ${table.name}`} onClick={() => onHistory(table)} />
      {canEdit && <IconButton icon="edit" label={`Edit ${table.name}`} onClick={() => onEdit(table)} />}
    </footer>
  </article>;
}
