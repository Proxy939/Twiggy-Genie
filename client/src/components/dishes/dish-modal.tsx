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

/** The dish's real facts, a quantity and one add button. There are no add-ons or instructions in the backend. */
export function DishModal({
  dish,
  cuisine,
  closed,
  onClose,
  add,
}: {
  dish: MenuDish | null;
  cuisine: string;
  closed: boolean;
  onClose: () => void;
  add: Add;
}) {
  return (
    <Dialog open={!!dish} onClose={onClose} label={dish?.name ?? "Dish"} className="max-w-dish-modal">
      {dish && <DishDetails d={dish} cuisine={cuisine} closed={closed} onClose={onClose} add={add} />}
    </Dialog>
  );
}

function DishDetails({ d, cuisine, closed, onClose, add }: { d: MenuDish; cuisine: string; closed: boolean; onClose: () => void; add: Add }) {
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const blocked = !d.allowed_for_you;
  const eta = etaText(d.eta_minutes);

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
          <h2 className="text-heading font-bold text-ink-900">{d.name}</h2>
          <p className="flex items-center gap-2 text-subhead font-semibold tabular-nums text-ink-900">
            <DietMark type={d.veg_type} />
            {rupees(d.price)}
          </p>
        </div>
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
