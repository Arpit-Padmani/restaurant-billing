import { useEffect, useState } from "react";
import { Modal } from "../ui/Modal";
import { SelectField } from "../ui/InputField";
import { money, type Table } from "../../api/client";

type Props = { open: boolean; tables: Table[]; onClose: () => void; onTransfer: (fromId: string, toId: string) => void };

export function TransferTableModal({ open, tables, onClose, onTransfer }: Props) {
  const from = tables.filter(t => t.status === "open"); const to = tables.filter(t => t.status === "free");
  const [f, setF] = useState(""); const [t, setT] = useState("");
  useEffect(() => { if (open) { setF(from[0]?.id ?? ""); setT(to[0]?.id ?? ""); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const empty = !from.length || !to.length;
  return <Modal open={open} title="Transfer table" onClose={onClose} confirmLabel="Confirm transfer" confirmDisabled={empty || !f || !t} onConfirm={() => onTransfer(f, t)}>
    {empty ? <p className="font-body text-body-md text-on-surface-variant">{!from.length ? "No occupied tables to move." : "No free tables to move to."}</p> : <>
      <SelectField label="From occupied table" value={f} onChange={e => setF(e.target.value)}>
        {from.map(x => <option key={x.id} value={x.id}>{x.name} (Order #{x.order_no}{x.amount !== undefined && ` · ${money(x.amount)}`})</option>)}
      </SelectField>
      <SelectField label="To free table" value={t} onChange={e => setT(e.target.value)}>
        {to.map(x => <option key={x.id} value={x.id}>{x.name} ({x.capacity} Seats{x.zone ? ` · ${x.zone}` : ""})</option>)}
      </SelectField>
    </>}
  </Modal>;
}
