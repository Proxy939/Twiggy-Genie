"use client";
import { DietMark, FlameIcon, PlusIcon } from "@/components/ui/icons";
import { Photo } from "@/components/ui/photo";
import { dishPhoto } from "@/lib/images";
import { rupees } from "@/lib/utils/format";
import type { MenuDish } from "@/types/api";

// Dish grid: 1 col, sm 2, 2xl 3, inside the centre region.
const SIZES = "(min-width: 1536px) 20vw, (min-width: 1280px) 25vw, (min-width: 640px) 45vw, 100vw";

const Spinner = () => (
  <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
);

/**
 * The title button opens the dish dialog (and covers the card); the round + adds one without opening it.
 * `photo`: the group's first card shows the dish photo; its variants share that photo, so they are compact text cards.
 * `isolate` keeps the z-10 add button below the sticky menu chips.
 */
export function DishCard({
  d,
  cuisine,
  photo,
  qty,
  busy,
  closed,
  optionCount = 1,
  onOpen,
  onAdd,
}: {
  d: MenuDish;
  cuisine: string;
  photo: boolean;
  qty: number;
  busy: boolean;
  closed: boolean;
  optionCount?: number;
  onOpen: () => void;
  onAdd: () => void;
}) {
  const blocked = !d.allowed_for_you;
  const label = qty > 0 ? `Add one more ${d.name}, ${qty} in cart` : `Add ${d.name}`;
  const addButton = !blocked && (
    <button
      type="button"
      aria-label={label}
      title={closed ? "Closed now" : undefined}
      disabled={closed || busy}
      aria-busy={busy}
      onClick={onAdd}
      className={`z-10 inline-flex h-10 min-w-10 items-center justify-center gap-1 rounded-full border-2 border-ink-900 px-2.5 text-meta font-bold shadow-btn transition-all hover:-translate-y-0.5 disabled:opacity-60 ${
        photo ? "absolute right-3 bottom-3" : "relative shrink-0 self-end"
      } ${
        qty > 0
          ? "bg-ink-900 text-white hover:bg-ink-700"
          : "bg-brand-500 text-ink-900 hover:bg-[#ff9a2e]"
      }`}
    >
      {busy ? (
        <Spinner />
      ) : (
        <>
          {qty > 0 && <span className="tabular-nums">{qty}×</span>}
          <PlusIcon width={18} height={18} />
          {qty === 0 && !closed && <span className="hidden pr-1 group-hover:inline group-focus-within:inline">Add</span>}
        </>
      )}
    </button>
  );
  return (
    <article
      className={`group relative isolate flex rounded-card border-2 border-ink-900 bg-white shadow-card transition-transform hover:-translate-y-0.5 ${
        photo ? "flex-col overflow-hidden" : "gap-3 p-4"
      }`}
    >
      {photo && (
        <div className="relative border-b-2 border-ink-900">
          <Photo
            src={dishPhoto(d.name, cuisine)}
            alt=""
            sizes={SIZES}
            className={`aspect-dish [&_img]:transition-transform [&_img]:duration-300 [&_img]:ease-out-soft group-hover:[&_img]:scale-[1.03] ${
              blocked ? "[&_img]:opacity-50 [&_img]:grayscale" : ""
            }`}
          />
          {optionCount > 1 && (
            <span className="absolute top-2.5 left-2.5 rounded-full border-2 border-ink-900 bg-white px-2.5 py-0.5 text-xs font-bold text-ink-900 shadow-btn">
              {optionCount} options
            </span>
          )}
          {addButton}
        </div>
      )}
      <div className={`flex min-w-0 flex-1 flex-col gap-1 ${photo ? "p-4" : ""}`}>
        <h3>
          <button
            type="button"
            onClick={onOpen}
            className={`line-clamp-2 text-left text-subhead font-bold underline-offset-2 after:absolute after:inset-0 after:rounded-card group-hover:underline focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-ink-900 ${
              blocked ? "text-ink-600" : "text-ink-900"
            }`}
          >
            {d.name}
          </button>
        </h3>
        <p className="text-body font-semibold tabular-nums text-ink-900">{rupees(d.price)}</p>
        <p className="flex flex-wrap items-center gap-x-1.5 text-meta tabular-nums text-ink-600">
          <DietMark type={d.veg_type} />
          <span aria-hidden>·</span>
          {d.spice_level > 0 ? (
            <span className="inline-flex items-center gap-0.5">
              <FlameIcon width={13} height={13} />
              Spice {d.spice_level}/5
            </span>
          ) : (
            <span>Not spicy</span>
          )}
          {/* Each dot wraps with the item after it, so no line ends in a dot. */}
          {d.rating > 0 && (
            <span className="inline-flex gap-1.5 whitespace-nowrap">
              <span aria-hidden>·</span>
              <span>
                <b className="font-semibold text-ink-900">{d.rating.toFixed(1)}</b>★
              </span>
            </span>
          )}
          <span className="inline-flex gap-1.5 whitespace-nowrap">
            <span aria-hidden>·</span>
            <span>{d.prep_minutes} min prep</span>
          </span>
        </p>
        {blocked && d.reason && <p className="text-meta font-medium text-chilli-700">{d.reason}</p>}
      </div>
      {!photo && addButton}
    </article>
  );
}
