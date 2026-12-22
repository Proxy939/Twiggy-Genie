import Link from "next/link";
import { Fragment } from "react";
import { Photo } from "@/components/ui/photo";
import { etaText, kmText, priceBand, type RestaurantLike } from "@/lib/utils/format";
import { StatusLine } from "./status-line";

// Grid columns from the cardGrid recipe: 1, sm 2, lg 3, xl 4, 2xl 5.
const SIZES = "(min-width: 1536px) 20vw, (min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw";

/** "2.1 km" with the number bolder than the unit. */
const Num = ({ text }: { text: string }) => {
  const [n, unit] = text.split(" ");
  return (
    <>
      <b className="font-semibold text-ink-900">{n}</b> {unit}
    </>
  );
};

/** The whole card is one link to the menu. Parts of the meta line that the data lacks are left out. */
export function RestaurantCard({ r, photo, showMatches = false }: { r: RestaurantLike; photo: string; showMatches?: boolean }) {
  const km = kmText(r.distance_km);
  const eta = etaText(r.min_eta_minutes);
  const meta = [
    r.rating > 0 && (
      <>
        <b className="font-semibold text-ink-900">{r.rating.toFixed(1)}</b>★
      </>
    ),
    r.cuisine,
    priceBand(r.price_band),
    km && <Num text={km} />,
    // min_eta_minutes is the fastest matching dish, so it is a lower bound for the restaurant.
    eta && (
      <>
        from <Num text={eta} />
      </>
    ),
  ].filter(Boolean);
  const matches = showMatches ? (r.matching_dishes ?? []).map((d) => d.name) : [];

  return (
    <Link
      href={`/restaurants/${r.id}`}
      className="group flex flex-col overflow-hidden rounded-card border-2 border-ink-900 bg-white shadow-card outline-offset-4 transition-transform hover:-translate-y-1"
    >
      <Photo
        src={photo}
        alt=""
        sizes={SIZES}
        className={`aspect-card border-b-2 border-ink-900 [&_img]:transition-transform [&_img]:duration-300 [&_img]:ease-out-soft group-hover:[&_img]:scale-[1.04] ${
          r.is_open ? "" : "[&_img]:opacity-60 [&_img]:grayscale"
        }`}
      />
      <div className="flex min-w-0 flex-col gap-0.5 p-3.5">
        <h3 className="truncate font-display text-subhead text-ink-900 underline-offset-2 group-hover:underline">{r.name}</h3>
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
          <p className="truncate text-meta font-semibold text-sky-700">
            Matches: {matches.slice(0, 2).join(", ")}
            {matches.length > 2 && ` +${matches.length - 2} more`}
          </p>
        )}
      </div>
    </Link>
  );
}
