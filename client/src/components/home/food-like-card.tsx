import Link from "next/link";
import { ClockIcon, StarIcon } from "@/components/ui/icons";
import { Photo } from "@/components/ui/photo";
import { etaText, kmText, priceBand, type RestaurantLike } from "@/lib/utils/format";

/**
 * Clean, airy food-discovery card modeled on the "Based In The Type Of Food You Like" grid:
 * Soft white card, floating top-left rating badge, green delivery/ETA row, price band, and compact bottom tags.
 */
export function FoodLikeCard({
  r,
  photo,
  showMatches = false,
}: {
  r: RestaurantLike;
  photo: string;
  showMatches?: boolean;
}) {
  const eta = etaText(r.min_eta_minutes);
  const km = kmText(r.distance_km);
  const firstMatch = showMatches ? r.matching_dishes?.[0] : undefined;

  return (
    <Link
      href={`/restaurants/${r.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line-200 bg-white p-2.5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-500/50 hover:shadow-md"
    >
      <div className="relative overflow-hidden rounded-xl">
        <Photo
          src={photo}
          alt=""
          sizes="(min-width: 1280px) 18vw, (min-width: 640px) 45vw, 100vw"
          className={`aspect-4/3 [&_img]:transition-transform [&_img]:duration-300 group-hover:[&_img]:scale-105 ${
            r.is_open ? "" : "[&_img]:opacity-55 [&_img]:grayscale"
          }`}
        />
        {r.rating > 0 && (
          <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-xs font-bold tabular-nums text-ink-900 shadow-xs backdrop-blur-xs">
            <StarIcon width={11} height={11} className="text-brand-500" />
            {r.rating.toFixed(1)}
          </span>
        )}
        {!r.is_open && (
          <span className="absolute top-2 right-2 rounded-full bg-ink-900/90 px-2 py-0.5 text-[11px] font-bold text-white">
            Closed
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5 px-1 pt-2.5 pb-1">
        <h3 className="line-clamp-1 text-body font-bold text-ink-900 group-hover:text-brand-600">{r.name}</h3>

        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="flex min-w-0 items-center gap-1.5 truncate text-ink-600">
            <span className="font-semibold text-leaf-700">Free delivery</span>
            {eta && (
              <>
                <span aria-hidden>·</span>
                <span className="inline-flex items-center gap-0.5 tabular-nums">
                  <ClockIcon width={11} height={11} className="text-leaf-700" />
                  {eta}
                </span>
              </>
            )}
          </span>
          <span className="shrink-0 font-bold tabular-nums text-brand-600">
            {firstMatch ? `₹${firstMatch.price}` : priceBand(r.price_band)}
          </span>
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-1 pt-1">
          <span className="rounded-md bg-surface-50 px-2 py-0.5 text-[11px] font-semibold text-ink-600">{r.cuisine}</span>
          {km && <span className="rounded-md bg-surface-50 px-2 py-0.5 text-[11px] font-medium tabular-nums text-ink-600">{km}</span>}
          {firstMatch && (
            <span className="max-w-full truncate rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
              {firstMatch.name}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
