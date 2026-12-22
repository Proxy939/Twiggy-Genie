import { rupees, statusLabel } from "@/lib/utils/format";
import type { Receipt as ReceiptData } from "@/types/api";

/** The order receipt. `status` is the live order status (the receipt's own status is a snapshot). Printed alone by "Download receipt". */
export function Receipt({ receipt: r, status }: { receipt: ReceiptData; status: string }) {
  const a = r.delivery_address;
  return (
    <section data-receipt data-testid="receipt" aria-label="Receipt" className="flex flex-col gap-3 border-t border-line-200 pt-4 text-meta">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-body font-bold text-ink-900">Receipt</h2>
        <p className="text-ink-600">
          {r.restaurant_name}, {r.restaurant_city} · {r.placed_at_ist}
        </p>
        <p className="break-all text-ink-600">
          Order <span className="tabular-nums">{r.order_id}</span>
        </p>
      </div>
      <ul className="flex flex-col gap-2">
        {r.items.map((i) => (
          <li key={i.dish_id} className="flex justify-between gap-3">
            <span className="min-w-0 text-ink-900">
              <span className="font-semibold tabular-nums">{i.quantity} ×</span> {i.name}
              <span className="block text-ink-600 tabular-nums">
                {rupees(i.unit_price_inr)} each
                {i.added_by_name && ` · Added by ${i.added_by_name}`}
              </span>
            </span>
            <span className="shrink-0 tabular-nums text-ink-900">{rupees(i.line_total_inr)}</span>
          </li>
        ))}
      </ul>
      <dl className="flex flex-col gap-1 border-t border-line-200 pt-3 tabular-nums">
        <div className="flex justify-between gap-3 text-ink-700">
          <dt>Subtotal</dt>
          <dd>{rupees(r.subtotal_inr)}</dd>
        </div>
        <div className="flex justify-between gap-3 text-ink-700">
          <dt>Delivery fee</dt>
          <dd>{rupees(r.delivery_fee_inr)}</dd>
        </div>
        <div className="flex justify-between gap-3 text-body font-bold text-ink-900">
          <dt>Total</dt>
          <dd>{rupees(r.total_inr)}</dd>
        </div>
      </dl>
      <dl className="grid gap-2.5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <dt className="text-ink-600">Deliver to</dt>
          <dd className="font-semibold text-ink-900">{a.address_text ? `${a.address_text}, ${a.city}` : a.city}</dd>
        </div>
        <div>
          <dt className="text-ink-600">Phone</dt>
          <dd className="font-semibold tabular-nums text-ink-900">{a.phone ?? "No phone added"}</dd>
        </div>
        <div>
          <dt className="text-ink-600">Payment</dt>
          <dd className="font-semibold text-ink-900">{r.payment_mode}</dd>
        </div>
        <div>
          <dt className="text-ink-600">Delivery estimate</dt>
          <dd className="font-semibold tabular-nums text-ink-900">{r.eta_minutes} min</dd>
        </div>
        <div>
          <dt className="text-ink-600">Status</dt>
          <dd className="font-semibold text-ink-900">{statusLabel(status)}</dd>
        </div>
      </dl>
    </section>
  );
}
