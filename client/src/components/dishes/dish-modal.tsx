"use client";
import { useRef, useState, type ReactNode } from "react";
import { InlineAlert } from "@/components/ui/alert";
import { Dialog } from "@/components/ui/dialog";
import { ArrowLeftIcon, BagIcon, DietMark, FlameIcon, MinusIcon, PlusIcon, StarIcon, XIcon } from "@/components/ui/icons";
import { Photo } from "@/components/ui/photo";
import { QuantityStepper } from "@/components/ui/stepper";
import { btn, iconBtn } from "@/components/ui/styles";
import { dishPhoto } from "@/lib/images";
import { allergenLabel, etaText, rupees } from "@/lib/utils/format";
import { baseName } from "@/lib/utils/menu";
import type { MenuDish } from "@/types/api";

const DIET = { veg: "Vegetarian", egg: "Contains egg" } as Record<string, string>;

type Add = (dishId: string, qty: number, name: string) => Promise<boolean>;

function variantLabel(name: string) {
  const m = name.match(/\((Regular|Large|Combo|Special)\)$/);
  return m ? m[1] : "Regular";
}

function variantShortCode(label: string, dupIndex: number, isDup: boolean) {
  const code = label === "Regular" ? "R" : label === "Large" ? "L" : label === "Combo" ? "C" : label === "Special" ? "S" : label.charAt(0).toUpperCase();
  return isDup ? `${code}${dupIndex}` : code;
}

/** Dish details modal: desktop 2-column card + mobile tactile circular rotating plate & size selector. */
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
  const [spinDeg, setSpinDeg] = useState(0);
  const swipeStartX = useRef<number | null>(null);

  const selectedIdx = Math.max(
    0,
    variants.findIndex((v) => v.id === selectedId),
  );
  const d = variants[selectedIdx] ?? initial;
  const blocked = !d.allowed_for_you;
  const eta = etaText(d.eta_minutes);

  // Detect duplicate variant labels (e.g. multiple "(Combo)" entries) so each option has a distinct label/code.
  const labelCounts = new Map<string, number>();
  for (const v of variants) {
    const l = variantLabel(v.name);
    labelCounts.set(l, (labelCounts.get(l) ?? 0) + 1);
  }
  const seenPerLabel = new Map<string, number>();
  const variantMeta = variants.map((v) => {
    const label = variantLabel(v.name);
    const isDup = (labelCounts.get(label) ?? 0) > 1;
    const dupIndex = (seenPerLabel.get(label) ?? 0) + 1;
    seenPerLabel.set(label, dupIndex);
    return {
      v,
      label,
      isDup,
      shortCode: variantShortCode(label, dupIndex, isDup),
      sub: isDup ? `Spice ${v.spice_level}/5 · ${v.prep_minutes}m` : `${v.prep_minutes} min prep`,
    };
  });

  function selectVariant(nextIdx: number, direction?: -1 | 1) {
    const clamped = (nextIdx + variants.length) % variants.length;
    const dir = direction ?? (clamped >= selectedIdx ? 1 : -1);
    setSelectedId(variants[clamped].id);
    setSpinDeg((deg) => deg + dir * 28);
    setError("");
  }

  // Smooth plate scale based on selected size/price tier (just like the mobile video's S/M/L plate scaling)
  const prices = variants.map((v) => v.price);
  const minP = Math.min(...prices);
  const maxP = Math.max(...prices);
  const sizeRatio = maxP > minP ? (d.price - minP) / (maxP - minP) : selectedIdx / Math.max(1, variants.length - 1);
  const plateScale = 0.88 + sizeRatio * 0.2;

  function onPlatePointerDown(e: React.PointerEvent) {
    swipeStartX.current = e.clientX;
  }
  function onPlatePointerUp(e: React.PointerEvent) {
    if (swipeStartX.current == null || variants.length <= 1) return;
    const dx = e.clientX - swipeStartX.current;
    swipeStartX.current = null;
    if (Math.abs(dx) >= 36) {
      selectVariant(selectedIdx + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    }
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

  const currentMeta = variantMeta[selectedIdx];

  return (
    <>
      {/* MOBILE LAYOUT (< md): Tactile circular rotating dish plate + flanking -/+ + circular size buttons */}
      <div className="flex min-h-dvh flex-col bg-linear-to-b from-[#fffaf2] via-cream to-white md:hidden">
        {/* Top bar */}
        <div className="flex items-start justify-between gap-3 px-4 pt-4 pb-2">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back to menu"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-line-200 bg-white text-ink-900 shadow-xs active:scale-95"
          >
            <ArrowLeftIcon width={18} height={18} />
          </button>

          <div className="min-w-0 flex-1 text-center">
            <h2 className="truncate font-display text-heading text-ink-900">{baseName(d.name)}</h2>
            <p className="mt-0.5 truncate text-xs font-medium text-ink-600">
              {currentMeta.label}
              {d.spice_level > 0 ? ` · Spice ${d.spice_level}/5` : " · Mild"}
              {` · ${d.prep_minutes} min prep`}
            </p>
          </div>

          <span className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full border border-line-200 bg-white px-2.5 text-xs font-bold tabular-nums text-ink-900 shadow-xs">
            <DietMark type={d.veg_type} />
            {d.rating > 0 && (
              <>
                <span>{d.rating.toFixed(1)}</span>
                <StarIcon width={11} height={11} className="text-brand-500" />
              </>
            )}
          </span>
        </div>

        {/* Center circular rotating & scaling dish plate with flanking - / + controls */}
        <div className="relative flex flex-col items-center justify-center px-6 pt-4 pb-2">
          <div className="relative flex w-full max-w-xs items-center justify-center">
            {/* Left decrement button */}
            <button
              type="button"
              aria-label={`Remove one ${d.name}`}
              disabled={qty <= 1 || busy}
              onClick={() => setQty((n) => Math.max(1, n - 1))}
              className="z-10 inline-flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-ink-900 bg-white text-ink-900 shadow-btn transition-transform active:scale-90 disabled:opacity-40"
            >
              <MinusIcon width={16} height={16} />
            </button>

            {/* Circular dish plate (touch-swipe left/right to switch options) */}
            <div
              onPointerDown={onPlatePointerDown}
              onPointerUp={onPlatePointerUp}
              style={{
                transform: `scale(${plateScale.toFixed(3)}) rotate(${spinDeg}deg)`,
              }}
              className="relative mx-3 size-52 shrink-0 touch-pan-y select-none rounded-full border-4 border-white bg-surface-100 shadow-[0_18px_36px_rgba(43,42,39,0.22)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            >
              <Photo
                src={dishPhoto(d.name, cuisine)}
                alt={d.name}
                sizes="14rem"
                className={`size-full rounded-full ${blocked ? "[&_img]:grayscale [&_img]:opacity-60" : ""}`}
              />
            </div>

            {/* Right increment button */}
            <button
              type="button"
              aria-label={`Add one ${d.name}`}
              disabled={qty >= 50 || busy}
              onClick={() => setQty((n) => Math.min(50, n + 1))}
              className="z-10 inline-flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-ink-900 bg-white text-ink-900 shadow-btn transition-transform active:scale-90 disabled:opacity-40"
            >
              <PlusIcon width={16} height={16} />
            </button>
          </div>

          {variants.length > 1 && (
            <p className="mt-2 text-[11px] font-medium text-ink-500">Swipe plate or tap a size below</p>
          )}
        </div>

        {/* Big centered price */}
        <div className="mt-1 flex flex-col items-center text-center">
          <p className="font-display text-display leading-none tabular-nums text-ink-900">{rupees(d.price * qty)}</p>
          {qty > 1 && (
            <span className="mt-1 rounded-full bg-surface-100 px-2.5 py-0.5 text-xs font-bold tabular-nums text-ink-700">
              {qty} × {rupees(d.price)}
            </span>
          )}
        </div>

        {/* Circular S / M / L / Combo option selector (matching the video!) */}
        {variants.length > 1 && (
          <div className="mt-5 flex flex-col items-center gap-2 px-4">
            <div role="radiogroup" aria-label="Choose dish size or option" className="flex flex-wrap items-center justify-center gap-3.5">
              {variantMeta.map(({ v, label, shortCode }, idx) => {
                const isSelected = v.id === d.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    aria-label={`${label} ${rupees(v.price)}`}
                    onClick={() => selectVariant(idx)}
                    className={`flex size-14 flex-col items-center justify-center rounded-full border-2 font-display transition-all duration-300 active:scale-95 ${
                      isSelected
                        ? "scale-110 border-ink-900 bg-saffron-500 text-ink-900 shadow-[0_6px_18px_rgba(242,138,25,0.42)]"
                        : "border-line-200 bg-white text-ink-600 shadow-xs hover:border-ink-900/40"
                    } ${!v.allowed_for_you ? "opacity-55" : ""}`}
                  >
                    <span className="text-subhead leading-none">{shortCode}</span>
                    <span className="mt-0.5 font-sans text-[10px] leading-none font-bold tabular-nums">{rupees(v.price)}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1 text-xs font-bold tabular-nums text-ink-500">
              {selectedIdx + 1}/{variants.length} · <span className="text-ink-900">{currentMeta.label}</span>
              <span className="text-ink-500"> ({currentMeta.sub})</span>
            </p>
          </div>
        )}

        {/* Real dish details strip (Diet, Jain, Spice, Allergens, ETA) */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5 px-4">
          <span className="rounded-full border border-line-200 bg-white px-3 py-1 text-xs font-semibold text-ink-700">
            {DIET[d.veg_type] ?? "Non-vegetarian"}
          </span>
          {d.jain_friendly && (
            <span className="rounded-full border border-leaf-600/30 bg-leaf-50 px-3 py-1 text-xs font-semibold text-leaf-700">
              Jain friendly
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full border border-line-200 bg-white px-3 py-1 text-xs font-semibold text-ink-700">
            <FlameIcon width={12} height={12} className="text-brand-600" />
            {d.spice_level > 0 ? `Spice ${d.spice_level}/5` : "Not spicy"}
          </span>
          {eta && (
            <span className="rounded-full border border-line-200 bg-white px-3 py-1 text-xs font-semibold tabular-nums text-ink-700">
              ~{eta} delivery
            </span>
          )}
          {d.allergens.length > 0 && (
            <span className="rounded-full border border-warn-500/40 bg-warn-50 px-3 py-1 text-xs font-semibold text-warn-700">
              Contains {d.allergens.map(allergenLabel).join(", ")}
            </span>
          )}
        </div>

        {(blocked && d.reason) || error ? (
          <div className="mt-3 px-4">
            {blocked && d.reason && <InlineAlert tone="error">{d.reason}</InlineAlert>}
            {error && <InlineAlert tone="error">{error}</InlineAlert>}
          </div>
        ) : null}

        {/* Curved bottom dock with signature dark pill Add to cart button */}
        <div className="mt-auto pt-5">
          <div className="rounded-t-[2rem] border-t-2 border-line-200 bg-white px-6 pt-4 pb-6 shadow-[0_-8px_24px_rgba(43,42,39,0.06)]">
            <button
              type="button"
              onClick={submit}
              disabled={blocked || closed || busy}
              aria-busy={busy}
              className="inline-flex min-h-13 w-full items-center justify-center gap-2.5 rounded-full border-2 border-ink-900 bg-ink-900 px-6 text-body font-bold text-white shadow-card transition-all active:translate-y-0.5 active:shadow-none disabled:opacity-55"
            >
              <BagIcon width={18} height={18} className="text-saffron-500" />
              <span className="tabular-nums">
                {closed ? "Closed now" : `Add to cart · ${rupees(d.price * qty)}`}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* DESKTOP LAYOUT (md+): Crisp 2-column modal with radio size cards and full facts table */}
      <div className="relative hidden flex-1 md:grid md:grid-cols-2">
        <button type="button" onClick={onClose} aria-label="Close" className={`${iconBtn} absolute top-3 right-3 z-10 bg-white shadow-float`}>
          <XIcon />
        </button>
        <Photo
          src={dishPhoto(d.name, cuisine)}
          alt=""
          sizes="440px"
          className={`min-h-110 ${blocked ? "[&_img]:grayscale" : ""}`}
        />
        <div className="flex min-w-0 flex-col gap-5 p-6">
          <div className="flex flex-col gap-1.5 pr-10">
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
              <div role="radiogroup" aria-label="Choose size or option" className="grid grid-cols-2 gap-2">
                {variantMeta.map(({ v, label, sub }, idx) => {
                  const isSelected = v.id === d.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => selectVariant(idx)}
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
    </>
  );
}
