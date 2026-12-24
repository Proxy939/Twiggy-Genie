"use client";
import { MixedRestaurantDialog } from "@/components/cart/mixed-restaurant-dialog";
import { DietMark, PlusIcon } from "@/components/ui/icons";
import { Photo } from "@/components/ui/photo";
import { useAddToCart } from "@/hooks/use-add-to-cart";
import { dishPhoto } from "@/lib/images";
import { etaText, rupees } from "@/lib/utils/format";
import type { Recommendation } from "@/types/api";

const Spinner = () => (
  <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
);

/** One recommended dish with its own Add (REST addToCart, same guards as the menu) and replace-cart choice. */
function RecCard({ d, top = false, partial = false }: { d: Recommendation; top?: boolean; partial?: boolean }) {
  const { add, busyId, pending, confirmReplace, cancelReplace } = useAddToCart(d.restaurant_name);
  const busy = busyId === d.id;
  const eta = etaText(d.eta_minutes);
  return (
    <article
      className={`flex overflow-hidden rounded-card border-2 border-ink-900 bg-white shadow-card ${
        top ? "flex-col @md:flex-row" : "flex-col"
      }`}
    >
      <Photo
        src={dishPhoto(d.name, d.cuisine)}
        alt=""
        sizes={top ? "(min-width: 768px) 320px, 90vw" : "(min-width: 768px) 260px, 90vw"}
        className={`shrink-0 border-ink-900 ${top ? "aspect-dish border-b-2 @md:w-2/5 @md:border-r-2 @md:border-b-0" : "aspect-banner border-b-2"}`}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-4">
        {top && <p className="text-meta font-bold text-brand-600">{partial ? "Closest match" : "Top pick"}</p>}
        <h4 className={`flex items-start gap-2 font-bold text-ink-900 ${top ? "text-subhead" : "text-body"}`}>
          <span className="mt-1">
            <DietMark type={d.veg_type} />
          </span>
          <span className="min-w-0">{d.name}</span>
        </h4>
        <p className="truncate text-meta text-ink-600">{d.restaurant_name}</p>
        <p className="flex flex-wrap items-center gap-x-1.5 text-meta tabular-nums text-ink-600">
          <b className="font-semibold text-ink-900">{rupees(d.price)}</b>
          {d.rating > 0 && (
            <span className="inline-flex gap-1.5 whitespace-nowrap">
              <span aria-hidden>·</span>
              <span>
                <b className="font-semibold text-ink-900">{d.rating.toFixed(1)}</b>★
              </span>
            </span>
          )}
          {eta && (
            <span className="inline-flex gap-1.5 whitespace-nowrap">
              <span aria-hidden>·</span>
              <span>{eta}</span>
            </span>
          )}
        </p>
        <p className="text-meta text-ink-700">{d.reason}</p>
        <button
          type="button"
          aria-label={`Add ${d.name} from ${d.restaurant_name}`}
          disabled={busy}
          aria-busy={busy}
          onClick={() => add(d.id, 1, d.name).catch(() => {})} // refusals are already toasted
          className="mt-auto inline-flex h-10 items-center justify-center gap-1 self-start rounded-full border-2 border-ink-900 bg-brand-500 px-3.5 text-meta font-bold text-ink-900 shadow-btn transition-all hover:-translate-y-0.5 hover:bg-[#ff9a2e] disabled:opacity-60"
        >
          {busy ? <Spinner /> : <PlusIcon width={18} height={18} />}
          Add
        </button>
      </div>
      <MixedRestaurantDialog
        open={!!pending}
        restaurantName={d.restaurant_name}
        message={pending?.message ?? ""}
        busy={!!pending && busyId === pending.dishId}
        onReplace={confirmReplace}
        onKeep={cancelReplace}
      />
    </article>
  );
}

/** Genie's shortlist from search_restaurants: the top pick, then the other options. `partial`: no dish matched every word. */
export function RecCards({ top, alternatives, partial = false }: { top: Recommendation; alternatives: Recommendation[]; partial?: boolean }) {
  return (
    <section aria-label={partial ? "Closest matches" : "Recommended dishes"} className="@container flex flex-col gap-3">
      <RecCard d={top} top partial={partial} />
      {alternatives.length > 0 && (
        <>
          <p className="text-meta font-semibold text-ink-700">Other options</p>
          <div className="grid grid-cols-1 gap-3 @md:grid-cols-2">
            {alternatives.map((d) => (
              <RecCard key={d.id} d={d} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
