"use client";
import { rupees } from "@/lib/utils/format";
import type { Preview } from "@/types/api";

/** The order summary from preview_order. Confirm sends an explicit "yes" to Genie; nothing is placed here. */
export function ConfirmCard({
  preview,
  active,
  onConfirm,
  onEdit,
}: {
  preview: Preview;
  active: boolean;
  onConfirm: () => void;
  onEdit: () => void;
}) {
  const a = preview.delivery_address;
  return (
    <section aria-label="Order summary" className="rounded-xl border border-neutral-300 bg-white p-4">
      <h3 className="font-semibold">Order summary · {preview.restaurant.name}</h3>
      <ul className="mt-2 divide-y divide-neutral-200">
        {preview.items.map((i) => (
          <li key={i.dish_id} className="flex justify-between gap-3 py-1.5">
            <span>
              {i.quantity} × {i.name}
            </span>
            <span className="tabular-nums">{rupees(i.line_total_inr)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t border-neutral-300 pt-2">
        <dt className="font-semibold">Total</dt>
        <dd className="text-right font-semibold tabular-nums">{rupees(preview.total_inr)}</dd>
        <dt className="text-neutral-600">Arrives in about</dt>
        <dd className="text-right tabular-nums text-neutral-600">{preview.eta_minutes} min</dd>
        <dt className="text-neutral-600">Deliver to</dt>
        <dd className="text-right text-neutral-600">{a.address_text ? `${a.address_text}, ${a.city}` : a.city}</dd>
      </dl>
      {preview.high_value && (
        <p className="mt-2 rounded-md bg-chilli-50 px-2.5 py-1.5 text-sm text-chilli-700">
          This is a high-value order, so Genie will ask you to confirm it twice.
        </p>
      )}
      {preview.warnings.map((w) => (
        <p key={w.code} className="mt-2 rounded-md bg-chilli-50 px-2.5 py-1.5 text-sm text-chilli-700">
          {w.message}
        </p>
      ))}
      {active && (
        <div className="mt-3 flex gap-2">
          <button onClick={onConfirm} className="min-h-10 rounded-lg bg-leaf-700 px-4 font-semibold text-white hover:bg-leaf-600">
            Confirm order
          </button>
          <button onClick={onEdit} className="min-h-10 rounded-lg border border-neutral-300 px-4 font-medium hover:bg-neutral-50">
            Edit order
          </button>
        </div>
      )}
    </section>
  );
}
