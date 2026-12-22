"use client";
import { ClockIcon, MapPinIcon, StoreIcon } from "@/components/ui/icons";
import { GenerateReveal } from "@/components/ui/generate-reveal";
import { btn, btnQuiet } from "@/components/ui/styles";
import { rupees } from "@/lib/utils/format";
import type { Preview } from "@/types/api";

/** Order summary from preview_order. Confirm sends an explicit "yes" to Genie; nothing is placed here. */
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
  const addr = a.address_text ? `${a.address_text}, ${a.city}` : a.city;
  return (
    <GenerateReveal onceKey="genie:confirm-card" variant="ui" duration={1400} reveal="fade" revealAt={820} fadeDuration={420}>
      <section aria-label="Order summary" className="overflow-hidden rounded-card border-2 border-ink-900 bg-white shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink-900 bg-sky-50 px-4 py-3">
        <h3 className="flex items-center gap-2 text-body font-bold text-ink-900">
          <StoreIcon width={16} height={16} className="text-brand-600" />
          <span>{preview.restaurant.name}</span>
        </h3>
        <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-meta font-semibold tabular-nums text-ink-900">
          <ClockIcon width={13} height={13} className="text-ink-600" />
          About {preview.eta_minutes} min
        </span>
      </div>

      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-start gap-2 rounded-thumb bg-surface-50 px-3 py-2 text-meta text-ink-700">
          <MapPinIcon width={16} height={16} className="mt-0.5 shrink-0 text-ink-600" />
          <span>Deliver to {addr}</span>
        </div>

        <ul className="divide-y divide-line-200 text-meta">
          {preview.items.map((i) => (
            <li key={i.dish_id} className="flex justify-between gap-3 py-2">
              <span className="text-ink-900">
                <span className="font-semibold tabular-nums">{i.quantity} ×</span> {i.name}
              </span>
              <span className="font-medium tabular-nums text-ink-900">{rupees(i.line_total_inr)}</span>
            </li>
          ))}
        </ul>

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t border-line-200 pt-3 text-body">
          <dt className="font-bold text-ink-900">Total</dt>
          <dd className="text-right font-bold tabular-nums text-ink-900">{rupees(preview.total_inr)}</dd>
        </dl>

        {preview.high_value && (
          <p className="rounded-thumb bg-chilli-50 px-3 py-2 text-meta font-medium text-chilli-700">
            This order is above ₹2,000, so Genie will ask you to confirm it twice.
          </p>
        )}
        {preview.warnings.map((w) => (
          <p key={w.code} className="rounded-thumb bg-chilli-50 px-3 py-2 text-meta font-medium text-chilli-700">
            {w.message}
          </p>
        ))}

        {active && (
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="button" onClick={onConfirm} className={`${btn} flex-1 sm:flex-none`}>
              Confirm order
            </button>
            <button type="button" onClick={onEdit} className={`${btnQuiet} flex-1 sm:flex-none`}>
              Edit order
            </button>
          </div>
        )}
      </div>
      </section>
    </GenerateReveal>
  );
}
