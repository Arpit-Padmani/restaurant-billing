import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useAppData } from "../../data/AppData";
import type { Order } from "../../data/types";
import { TextareaField } from "../ui/InputField";
import { Modal } from "../ui/Modal";
import { useToast } from "../ui/Toast";

type Props = {
  order: Order | null;
  onClose: () => void;
  onCancelled?: () => void;
};

/**
 * Shared confirmation dialog to cancel an open order (Takeaway, Delivery, or Dine-in).
 * Mirrors backend rule: once the kitchen starts any item, only Admin can cancel with a reason.
 */
export function CancelOrderModal({ order, onClose, onCancelled }: Props) {
  const { user } = useAuth();
  const { actions } = useAppData();
  const toast = useToast();
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (order) {
      setReason("");
      setErr("");
    }
  }, [order?.id]);

  if (!order) return null;

  const started = order.lines.some(
    l => l.status !== "draft" && l.status !== "pending" && l.status !== "cancelled",
  );
  const isAdmin = user?.role === "admin";
  const blocked = started && !isAdmin;
  const kind = order.type === "takeaway" ? "takeaway" : order.type === "delivery" ? "delivery" : "dine-in";

  const confirm = async () => {
    if (blocked) return;
    if (started && !reason.trim()) {
      setErr("Enter a reason for cancelling this order.");
      return;
    }
    const r = await actions.cancelOrder(order.id, reason.trim() || undefined);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    toast(`Order #${order.no} cancelled`);
    onClose();
    onCancelled?.();
  };

  return (
    <Modal
      open={!!order}
      title={`Cancel ${kind} order #${order.no}?`}
      onClose={onClose}
      confirmLabel="Cancel order"
      cancelLabel={blocked ? "Close" : "Keep order"}
      danger
      hideConfirm={blocked}
      onConfirm={confirm}
    >
      <p className="font-body text-body-md text-on-surface-variant">
        {started
          ? isAdmin
            ? "The kitchen has already started preparing this order. Enter a reason to cancel it."
            : "The kitchen has already started preparing this order. Only an Admin can cancel it, with a reason."
          : `This will cancel Order #${order.no}${order.customerName ? ` (${order.customerName})` : ""} and remove it from active orders.`}
      </p>
      {!blocked && (
        <TextareaField
          label={started ? "Cancellation reason *" : "Cancellation reason (optional)"}
          value={reason}
          onChange={e => {
            setReason(e.target.value);
            setErr("");
          }}
          error={err}
          placeholder="e.g. Customer cancelled pickup"
          autoFocus
        />
      )}
    </Modal>
  );
}
