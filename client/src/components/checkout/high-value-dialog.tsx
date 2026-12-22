"use client";
import { Dialog } from "@/components/ui/dialog";
import { btn, btnText } from "@/components/ui/styles";
import { rupees } from "@/lib/utils/format";

/** Second, explicit confirm the server demands for large orders (E_HIGH_VALUE_RECONFIRM). */
export function HighValueDialog({
  open,
  total,
  busy,
  onConfirm,
  onClose,
}: {
  open: boolean;
  total: number;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    // While placing, Go back and Escape would close the dialog but the order is placed anyway.
    <Dialog open={open} onClose={() => !busy && onClose()} label="Confirm a large order" className="max-w-confirm">
      <div className="flex flex-col gap-3 p-6">
        <h2 className="text-heading font-bold text-ink-900">This order is {rupees(total)}. Place it?</h2>
        <p className="text-body text-ink-700">Orders this large need a second confirmation.</p>
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className={btnText}>
            Go back
          </button>
          <button type="button" onClick={onConfirm} disabled={busy} aria-busy={busy} className={`${btn} tabular-nums`}>
            Place {rupees(total)} order
          </button>
        </div>
      </div>
    </Dialog>
  );
}
