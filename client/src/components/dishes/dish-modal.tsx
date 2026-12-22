"use client";
import { useState, type ReactNode } from "react";
import { InlineAlert } from "@/components/ui/alert";
import { Dialog } from "@/components/ui/dialog";
import { DietMark, FlameIcon, XIcon } from "@/components/ui/icons";
import { Photo } from "@/components/ui/photo";
import { QuantityStepper } from "@/components/ui/stepper";
import { btn, iconBtn } from "@/components/ui/styles";
import { dishPhoto } from "@/lib/images";
import { allergenLabel, etaText, rupees } from "@/lib/utils/format";
import type { MenuDish } from "@/types/api";

const DIET = { veg: "Vegetarian", egg: "Contains egg" } as Record<string, string>;

type Add = (dishId: string, qty: number, name: string) => Promise<boolean>;

function variantLabel(name: string) {
  const m = name.match(/\((Regular|Large|Combo|Special)\)$/);
  return m ? m[1] : "Regular";
}

/** Dish details modal with real size/variant switching, quantity stepper, and add-to-cart action. */
export function DishModal({
  dish,
  variants = [],
  cuisine,
  closed,
  onClose,
  add,
}: {
  dish: MenuDish | null;
  variants?: MenuDish[];
  cuisine: string;
  closed: boolean;
  onClose: () => void;
  add: Add;
}) {
  return (
    <Dialog open={!!dish} onClose={onClose} label={dish?.name ?? "Dish"} className="max-w-dish-modal">
      {dish && (
        <DishDetails
          key={dish.id}
          initial={dish}
          variants={variants.length > 0 ? variants : [dish]}
          cuisine={cuisine}
          closed={closed}
          onClose={onClose}
          add={add}
        />
      )}
    </Dialog>
  );
}

function DishDetails({
  initial,
  variants,
  cuisine,
  closed,
  onClose,
  add,
}: {
  initial: MenuDish;
  variants: MenuDish[];
  cuisine: string;
  closed: boolean;
  onClose: () => void;
  add: Add;
}) {
  const [selectedId, setSelectedId] = useState(initial.id);
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const d = variants.find((v) => v.id === selectedId) ?? initial;
  const blocked = !d.allowed_for_you;
  const eta = etaText(d.eta_minutes);

  // Detect duplicate variant labels (e.g. multiple "(Combo)" entries) so each option shows a clear differentiator.
  const labelCounts = new Map<string, number>();
  for (const v of variants) {
    const l = variantLabel(v.name);
    labelCounts.set(l, (labelCounts.get(l) ?? 0) + 1);
  }

  async function submit() {
    setBusy(true);
    setError("");
    try {
      await add(d.id, qty, d.name);
      onClose(); // added, or parked for the replace-cart dialog, which takes over
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't add that dish.");
      setBusy(false);
    }
  }

  const facts: [string, ReactNode][] = [
    ["Diet", DIET[d.veg_type] ?? "Non-vegetarian"],
    ["Jain friendly", d.jain_friendly ? "Yes" : "No"],
    [
      "Spice level",
      d.spice_level > 0 ? (
        <span key="spice" className="inline-flex items-center gap-1.5">
          <span aria-hidden className="inline-flex">
            {[1, 2, 3, 4, 5].map((n) => (
              <FlameIcon key={n} width={14} height={14} className={n <= d.spice_level ? "text-brand-600" : "text-line-300"} />
            ))}
          </span>
          {d.spice_level} of 5
        </span>
      ) : (
        "Not spicy"
      ),
    ],
    ["Allergens", d.allergens.length ? d.allergens.map(allergenLabel).join(", ") : "None listed"],
    ["Prep time", `${d.prep_minutes} min`],
    ...(eta ? [["Arrives in about", eta] as [string, string]] : []),
    ...(d.rating > 0 ? [["Rating", `${d.rating.toFixed(1)}★`] as [string, string]] : []),
  ];

  return (
    <div className="relative grid flex-1 max-md:grid-rows-[auto_1fr] md:grid-cols-2">
      <button type="button" onClick={onClose} aria-label="Close" className={`${iconBtn} absolute top-3 right-3 z-10 bg-white shadow-float`}>
        <XIcon />
      </button>
      <Photo
        src={dishPhoto(d.name, cuisine)}
        alt=""
        sizes="(min-width: 768px) 440px, 100vw"
        className={`aspect-dish md:aspect-auto md:min-h-110 ${blocked ? "[&_img]:grayscale" : ""}`}
      />
      <div className="flex min-w-0 flex-col gap-5 p-6">
        <div className="flex flex-col gap-1.5 md:pr-10">
          <h2 className="text-heading text-ink-900">{d.name}</h2>
          <p className="flex items-center gap-2 text-subhead font-semibold tabular-nums text-ink-900">
            <DietMark type={d.veg_type} />
            {rupees(d.price)}
          </p>
        </div>

        {variants.length > 1 && (
          <fieldset className="flex flex-col gap-2 border-t border-line-200 pt-4">
            <div className="flex items-baseline justify-between gap-2">
              <legend className="text-meta font-bold text-ink-900">Choose size / option</legend>
              <span className="text-xs font-medium text-ink-500">{variants.length} options</span>
            </div>
            <div role="radiogroup" aria-label="Choose size or option" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {variants.map((v) => {
                const label = variantLabel(v.name);
                const isSelected = v.id === d.id;
                const isDup = (labelCounts.get(label) ?? 0) > 1;
                const sub = isDup
                  ? `Spice ${v.spice_level}/5 · ${v.prep_minutes}m`
                  : `${v.prep_minutes} min prep`;

                return (
                  <button
                    key={v.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => {
                      setSelectedId(v.id);
                      setError("");
                    }}
                    className={`flex items-center justify-between gap-2 rounded-input border-2 px-3 py-2 text-left transition-all ${
                      isSelected
                        ? "border-ink-900 bg-brand-50 shadow-btn"
                        : "border-line-200 bg-white hover:border-ink-900/50 hover:bg-surface-50"
                    } ${!v.allowed_for_you ? "opacity-60" : ""}`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-meta font-bold text-ink-900">{label}</span>
                      <span className="block truncate text-xs text-ink-600">
                        {v.allowed_for_you ? sub : "Blocked by profile"}
                      </span>
                    </span>
                    <span className="shrink-0 text-meta font-bold tabular-nums text-ink-900">{rupees(v.price)}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-t border-line-200 pt-4 text-body">
          {facts.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-ink-600">{k}</dt>
              <dd className="font-medium tabular-nums text-ink-900">{v}</dd>
            </div>
          ))}
        </dl>

        {blocked && d.reason && <InlineAlert tone="error">{d.reason}</InlineAlert>}
        {error && <InlineAlert tone="error">{error}</InlineAlert>}

        <div className="mt-auto flex items-center gap-3 border-t border-line-200 pt-4">
          <div className="flex">
            <QuantityStepper value={qty} onChange={setQty} min={1} max={50} label={d.name} />
          </div>
          <button type="button" onClick={submit} disabled={blocked || closed || busy} aria-busy={busy} className={`${btn} flex-1`}>
            {closed ? "Closed now" : `Add to cart · ${rupees(d.price * qty)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
