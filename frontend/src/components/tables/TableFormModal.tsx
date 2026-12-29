import { useEffect, useState } from "react";
import { Modal } from "../ui/Modal";
import { InputField } from "../ui/InputField";
import type { Table } from "../../api/client";

export type TableForm = { name: string; capacity: number; zone: string };
type Props = { open: boolean; table?: Table | null; existingNames: string[]; onClose: () => void; onSave: (v: TableForm) => void; onDelete?: () => void };

/** Add (table = null) or edit a table. */
export function TableFormModal({ open, table, existingNames, onClose, onSave, onDelete }: Props) {
  const [name, setName] = useState(""); const [capacity, setCapacity] = useState("4"); const [zone, setZone] = useState("");
  const [errors, setErrors] = useState<{ name?: string; capacity?: string }>({});
  useEffect(() => { if (open) { setName(table?.name ?? ""); setCapacity(String(table?.capacity ?? 4)); setZone(table?.zone ?? ""); setErrors({}); } }, [open, table]);

  const submit = () => {
    const e: typeof errors = {}; const n = name.trim(); const c = Number(capacity);
    if (!n) e.name = "Enter a table number.";
    else if (existingNames.some(x => x.toLowerCase() === n.toLowerCase() && x !== table?.name)) e.name = `${n} already exists.`;
    if (!Number.isInteger(c) || c < 1 || c > 20) e.capacity = "Capacity must be between 1 and 20.";
    setErrors(e);
    if (!Object.keys(e).length) onSave({ name: n, capacity: c, zone: zone.trim() });
  };
  return <Modal open={open} title={table ? `Edit ${table.name}` : "Add table"} onClose={onClose} confirmLabel="Save table" onConfirm={submit}>
    <InputField label="Table number" placeholder="e.g. T-09" value={name} onChange={e => setName(e.target.value)} error={errors.name} autoFocus />
    <InputField label="Seating capacity" type="number" min={1} max={20} value={capacity} onChange={e => setCapacity(e.target.value)} error={errors.capacity} />
    <InputField label="Section / zone" placeholder="Main Hall, Patio, Window" value={zone} onChange={e => setZone(e.target.value)} />
    {table && onDelete && <button type="button" onClick={onDelete} className="self-start font-label text-label-md text-error underline">Delete this table</button>}
  </Modal>;
}
