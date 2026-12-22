import Link from "next/link";
import { Fragment } from "react";
import { ClockIcon, StarIcon } from "@/components/ui/icons";
import { Photo } from "@/components/ui/photo";
import { etaText, kmText, priceBand, type RestaurantLike } from "@/lib/utils/format";
import { StatusLine } from "./status-line";

// Grid columns from the cardGrid recipe: 1, sm 2, lg 3, xl 4, 2xl 5.
const SIZES = "(min-width: 1536px) 20vw, (min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw";

const Num = ({ text }: { text: string }) => {
  const [n, unit] = text.split(" ");
  return (
    <>
      <b className="font-semibold text-ink-900">{n}</b> {unit}
    </>
  );
};

/** DoorDash / Uber Eats style restaurant card with on-photo delivery & ETA pills and rating badge. */
export function RestaurantCard({ r, photo, showMatches = false }: { r: RestaurantLike; photo: string; showMatches?: boolean }) {
  const km = kmText(r.distance_km);
  const eta = etaText(r.min_eta_minutes);
  const meta = [r.cuisine, priceBand(r.price_band), km && <Num text={km} />].filter(Boolean);
  const matches = showMatches ? (r.matching_dishes ?? []).map((d) => d.name) : [];

  return (
    <Link
      href={`/restaurants/${r.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-card border-2 border-ink-900 bg-white shadow-card outline-offset-4 transition-all duration-200 hover:-translate-y-1 hover:shadow-card-lg"
    >
      <div className="relative border-b-2 border-ink-900">
        <Photo
          src={photo}
          alt=""
          sizes={SIZES}
          className={`aspect-card [&_img]:transition-transform [&_img]:duration-300 [&_img]:ease-out-soft group-hover:[&_img]:scale-[1.05] ${
            r.is_open ? "" : "[&_img]:opacity-55 [&_img]:grayscale"
          }`}
        />
        {/* Top-left merchandising pill */}
        <span
          className={`absolute top-2.5 left-2.5 inline-flex items-center rounded-full border-2 border-ink-900 px-2.5 py-0.5 text-xs font-bold tracking-tight ${
            r.is_open ? "bg-saffron-500 text-ink-900" : "bg-ink-900 text-white"
          }`}
        >
          {r.is_open ? "₹0 delivery" : "Closed"}
        </span>

        {/* Uber Eats style floating bottom-right ETA pill */}
        {eta && r.is_open && (
          <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full border-2 border-ink-900 bg-white px-2.5 py-1 text-xs font-bold tabular-nums text-ink-900 shadow-btn">
            <ClockIcon width={12} height={12} className="text-brand-600" />
            {eta}
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1 p-3.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 truncate font-display text-subhead text-ink-900 underline-offset-2 group-hover:underline">
            {r.name}
          </h3>
          {r.rating > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border-[1.5px] border-ink-900 bg-surface-50 px-2 py-0.5 text-xs font-bold tabular-nums text-ink-900">
              {r.rating.toFixed(1)}
              <StarIcon width={11} height={11} className="text-brand-500" />
            </span>
          )}
        </div>

        <p className="truncate text-meta tabular-nums text-ink-600">
          {meta.map((part, i) => (
            <Fragment key={i}>
              {i > 0 && <span aria-hidden> · </span>}
              {part}
            </Fragment>
          ))}
        </p>

        <StatusLine isOpen={r.is_open} hours={r.open_hours} />

        {matches.length > 0 && (
          <p className="mt-1 truncate rounded-thumb border border-ink-900/15 bg-sky-50 px-2 py-1 text-xs font-semibold text-sky-700">
            Popular match: {matches.slice(0, 2).join(", ")}
            {matches.length > 2 && ` +${matches.length - 2}`}
          </p>
        )}
      </div>
    </Link>
  );
}
