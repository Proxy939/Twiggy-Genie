"use client";
import { Dialog } from "@/components/ui/dialog";
import { btn, btnText } from "@/components/ui/styles";
import { rupees } from "@/lib/utils/format";

/** Second, explicit confirm the server demands for high-value or over-budget orders. */
export function HighValueDialog({
  open,
  total,
  highValue = true,
  budget = null,
  busy,
  onConfirm,
  onClose,
}: {
  open: boolean;
  total: number;
  highValue?: boolean;
  budget?: number | null;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const overBudget = budget != null;
  const label = highValue ? "Confirm a large order" : "Confirm over-budget order";
  const body =
    highValue && overBudget
      ? `Above your ${rupees(budget)} budget and above ₹2,000, so this order needs a second confirmation.`
      : overBudget
        ? `Above your ${rupees(budget)} budget. Confirm once more to place it.`
        : "Orders this large need a second confirmation.";
  return (
    // While placing, Go back and Escape would close the dialog but the order is placed anyway.
    <Dialog open={open} onClose={() => !busy && onClose()} label={label} className="max-w-confirm">
      <div className="flex flex-col gap-3 p-6">
        <h2 className="text-heading font-bold text-ink-900">This order is {rupees(total)}. Place it?</h2>
        <p className="text-body text-ink-700">{body}</p>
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
