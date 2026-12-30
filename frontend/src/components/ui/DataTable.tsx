import type { ReactNode } from "react";
import { Panel } from "./Panel";
import { Icon } from "./Icon";

export type Column<T> = { header: string; align?: "left" | "right" | "center"; cell: (row: T) => ReactNode; className?: string };
const al = { left: "text-left", right: "text-right", center: "text-center" };

/** Bordered table with header row, dividers and an empty state. */
export function DataTable<T>({ columns, rows, rowKey, empty, rowClassName, onRowClick }: {
  columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string; empty?: { icon: string; title: string; text: string }; rowClassName?: (r: T) => string; onRowClick?: (r: T) => void;
}) {
  return <Panel className="overflow-hidden">
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <thead><tr className="border-b-[1.5px] border-outline-variant bg-surface-low text-on-surface-variant">
          {columns.map((c, i) => <th key={c.header + i} scope="col" className={`px-gutter-md py-gutter-md font-label text-label-md first:pl-gutter-lg last:pr-gutter-lg ${al[c.align ?? "left"]}`}>{c.header}</th>)}
        </tr></thead>
        <tbody className="divide-y divide-outline-variant/60">
          {rows.map(r => <tr key={rowKey(r)} className={rowClassName?.(r)} onClick={onRowClick ? () => onRowClick(r) : undefined}>
            {columns.map((c, i) => <td key={i} className={`px-gutter-md py-gutter-md align-middle font-body text-body-md first:pl-gutter-lg last:pr-gutter-lg ${al[c.align ?? "left"]} ${c.className ?? ""}`}>{c.cell(r)}</td>)}
          </tr>)}
        </tbody>
      </table>
    </div>
    {rows.length === 0 && empty && <div className="flex flex-col items-center gap-gutter-sm p-section text-center">
      <Icon name={empty.icon} size={40} className="text-on-surface-variant" />
      <p className="font-headline text-title-md text-on-surface">{empty.title}</p>
      <p className="font-body text-body-md text-on-surface-variant">{empty.text}</p>
    </div>}
  </Panel>;
}
