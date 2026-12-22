import type { ReactNode } from "react";
import { InlineAlert } from "@/components/ui/alert";
import { card } from "@/components/ui/styles";
import { rupees } from "@/lib/utils/format";

type Line = { name: string; quantity: number; lineTotal: number };

/** Backend totals only: the line totals add up to the server total, and delivery is always ₹0. Checkout and tracking. */
export function OrderSummary({
  restaurantName,
  items,
  total,
  warnings = [],
  children,
}: {
  restaurantName: string;
  items: Line[];
  total: number;
  warnings?: { code: string; message: string }[];
  children?: ReactNode;
}) {
  const sum = items.reduce((s, i) => s + i.lineTotal, 0);
  return (
    <section aria-labelledby="summary-title" className={`${card} flex flex-col gap-4 p-5 lg:p-6`}>
      <div>
        <h2 id="summary-title" className="text-subhead font-bold text-ink-900">
          Order summary
        </h2>
        <p className="text-meta text-ink-600">{restaurantName}</p>
      </div>
      <ul className="flex flex-col gap-2 text-meta">
        {items.map((i, n) => (
          <li key={n} className="flex justify-between gap-3">
            <span className="min-w-0 text-ink-900">
              <span className="font-semibold tabular-nums">{i.quantity} ×</span> {i.name}
            </span>
            <span className="shrink-0 tabular-nums text-ink-900">{rupees(i.lineTotal)}</span>
          </li>
        ))}
      </ul>
      <dl className="grid grid-cols-[1fr_auto] gap-y-1.5 border-t border-line-200 pt-4 text-meta">
        <dt className="text-ink-600">Items</dt>
        <dd className="text-right tabular-nums text-ink-600">{rupees(sum)}</dd>
        <dt className="text-ink-600">Delivery fee</dt>
        <dd className="text-right tabular-nums text-ink-600">{rupees(0)}</dd>
        <dt className="mt-1 text-subhead font-bold text-ink-900">Total</dt>
        <dd className="mt-1 text-right text-subhead font-bold tabular-nums text-ink-900">{rupees(total)}</dd>
      </dl>
      {warnings.map((w) => (
        <InlineAlert key={w.code} tone="warn">
          {w.message}
        </InlineAlert>
      ))}
      {children}
    </section>
  );
}
