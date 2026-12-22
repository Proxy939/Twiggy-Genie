import Link from "next/link";
import { InlineAlert } from "@/components/ui/alert";
import { Photo } from "@/components/ui/photo";
import { btnText } from "@/components/ui/styles";
import { restaurantCover } from "@/lib/images";
import { etaText, priceBand } from "@/lib/utils/format";
import type { MenuOut } from "@/types/api";
import { StatusLine } from "./status-line";

/** Cover band with the name panel over its lower edge. `eta` is the fastest dish's eta_minutes (the menu has no restaurant ETA), so it reads "From". */
export function RestaurantHero({ r, eta }: { r: MenuOut["restaurant"]; eta: number | null }) {
  const etaLabel = etaText(eta);
  return (
    <section aria-labelledby="restaurant-name" className="flex flex-col gap-4">
      <Photo
        src={restaurantCover(r.id, r.cuisine)}
        alt=""
        sizes="(min-width: 1680px) 1600px, 100vw"
        priority
        className={`h-50 rounded-banner border-2 border-ink-900 shadow-card lg:h-64 ${r.is_open ? "" : "[&_img]:grayscale"}`}
      />
      <div className="relative mx-3 -mt-16 flex flex-col gap-5 rounded-card border-2 border-ink-900 bg-white p-5 shadow-card sm:mx-6 lg:-mt-24 lg:flex-row lg:items-end lg:justify-between lg:p-6">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h1 id="restaurant-name" className="text-title text-ink-900">
            {r.name}
          </h1>
          <p className="text-meta tabular-nums text-ink-600">
            {r.rating > 0 && (
              <>
                <b className="font-semibold text-ink-900">{r.rating.toFixed(1)}</b>★ ·{" "}
              </>
            )}
            {r.cuisine} · {priceBand(r.price_band)} · {r.city}
          </p>
          <StatusLine isOpen={r.is_open} hours={r.open_hours} />
          {/* Restaurant-supplied text: shown as data, never acted on. */}
          <p className="mt-1 max-w-prose text-body text-ink-700">{r.description}</p>
        </div>
        <dl className="flex shrink-0 divide-x-2 divide-ink-900 self-start rounded-card border-2 border-ink-900 bg-surface-50 lg:self-auto">
          {etaLabel && (
            <div className="flex flex-col-reverse px-5 py-3">
              <dt className="text-meta text-ink-600">delivery time</dt>
              <dd className="text-subhead font-bold tabular-nums text-ink-900">From {etaLabel}</dd>
            </div>
          )}
          <div className="flex flex-col-reverse px-5 py-3">
            <dt className="text-meta text-ink-600">delivery fee</dt>
            <dd className="text-subhead font-bold tabular-nums text-ink-900">₹0</dd>
          </div>
        </dl>
      </div>
      {!r.is_open && (
        <InlineAlert
          tone="error"
          action={
            <Link href="/restaurants" className={btnText}>
              Find open restaurants
            </Link>
          }
        >
          This restaurant is closed right now. Hours: {r.open_hours.replace("-", "–")}.
        </InlineAlert>
      )}
    </section>
  );
}
