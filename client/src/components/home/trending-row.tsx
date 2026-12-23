import Link from "next/link";
import { ArrowRightIcon, StarIcon } from "@/components/ui/icons";
import { Photo } from "@/components/ui/photo";
import { Skeleton } from "@/components/ui/skeleton";
import { mobileRail } from "@/components/ui/styles";
import { restaurantPhoto } from "@/lib/images";
import { etaText, priceBand } from "@/lib/utils/format";
import type { SearchResult } from "@/types/api";

/**
 * 3-card Trending / Top Rated spotlight row inspired by the reference:
 * White side cards flanking a vibrant orange featured center card, each with a circular plated dish photo on the right.
 */
export function TrendingRow({ items, city }: { items: SearchResult[] | null; city: string }) {
  if (!items) {
    return (
      <div aria-hidden className={`grid grid-cols-1 gap-4 md:grid-cols-3 ${mobileRail}`}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-36 rounded-2xl" />
        ))}
      </div>
    );
  }
  if (!items.length) return null;

  const topThree = items.slice(0, 3);
  const used = new Set<string>();

  return (
    <div className={`grid grid-cols-1 gap-4 md:grid-cols-3 ${mobileRail}`}>
      {topThree.map((r, i) => {
        const featured = i === 1 && topThree.length >= 2;
        const photo = restaurantPhoto(r.id, r.cuisine, used);
        used.add(photo);
        const eta = etaText(r.min_eta_minutes);

        return (
          <Link
            key={r.id}
            href={`/restaurants/${r.id}`}
            className={`group relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl border p-4 transition-all duration-200 hover:-translate-y-0.5 ${
              featured
                ? "border-brand-600 bg-brand-500 text-white shadow-md hover:shadow-lg"
                : "border-line-200 bg-white text-ink-900 shadow-xs hover:border-brand-500/50 hover:shadow-md"
            }`}
          >
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                  featured ? "text-white/90" : "text-brand-600"
                }`}
              >
                <StarIcon width={12} height={12} className={featured ? "text-saffron-500" : "text-brand-500"} />
                {featured ? `Top pick in ${city}` : "Top rated"}
              </span>

              <h3 className={`truncate text-body font-bold ${featured ? "text-white" : "text-ink-900"}`}>{r.name}</h3>

              <p className={`truncate text-xs ${featured ? "text-white/85" : "text-ink-600"}`}>
                {r.cuisine} · {priceBand(r.price_band)}
              </p>
              <p className={`text-xs tabular-nums ${featured ? "text-white/85" : "text-ink-500"}`}>
                {r.rating.toFixed(1)} ★{eta ? ` · ${eta}` : ""}
              </p>

              <div className="mt-2 flex items-center gap-2">
                <span
                  className={`inline-flex size-7 items-center justify-center rounded-full transition-transform group-hover:translate-x-0.5 ${
                    featured ? "bg-white text-brand-600" : "bg-brand-500 text-white"
                  }`}
                >
                  <ArrowRightIcon width={14} height={14} />
                </span>
                <span className={`text-xs font-bold ${featured ? "text-white" : "text-ink-700"}`}>View menu</span>
              </div>
            </div>

            <div
              className={`size-24 shrink-0 overflow-hidden rounded-full shadow-sm sm:size-26 ${
                featured ? "border-4 border-white/90" : "border-4 border-surface-50"
              }`}
            >
              <Photo
                src={photo}
                alt=""
                sizes="7rem"
                className="size-full [&_img]:transition-transform [&_img]:duration-300 group-hover:[&_img]:scale-105"
              />
            </div>
          </Link>
        );
      })}
    </div>
  );
}
