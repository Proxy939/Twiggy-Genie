"use client";
import { useRef, useState } from "react";
import { ChevronDownIcon, DietMark } from "@/components/ui/icons";
import { btn, btnText, chip, popoverPanel } from "@/components/ui/styles";
import { useDismiss } from "@/hooks/use-dismiss";
import { CUISINES } from "@/lib/utils/format";

export type Patch = Record<string, string | null>;

/** Backend filter params (all but q); "Clear all" removes these and keeps the search words. */
export const FILTER_KEYS = ["cuisine", "min_rating", "max_price", "max_eta_minutes", "min_spice", "veg_only", "open_only"];

// Short chip labels keep the whole bar on one row from 1280 px; the popover title says what is filtered.
const POPOVERS: { key: string; label: string; title?: string; options: [string, string][]; active: (v: string) => string }[] = [
  { key: "min_rating", label: "Rating", options: [["3.5", "3.5+ ★"], ["4.0", "4.0+ ★"], ["4.5", "4.5+ ★"]], active: (v) => `${v}+ ★` },
  { key: "max_price", label: "Price", title: "Dish price", options: [["200", "Up to ₹200"], ["300", "Up to ₹300"], ["500", "Up to ₹500"]], active: (v) => `Up to ₹${v}` },
  { key: "max_eta_minutes", label: "Delivery time", options: [["20", "20 min or less"], ["30", "30 min or less"], ["45", "45 min or less"]], active: (v) => `Up to ${v} min` },
  { key: "min_spice", label: "Spice", options: [["2", "2+ of 5"], ["3", "3+ of 5"], ["4", "4+ of 5"]], active: (v) => `Spice ${v}+` },
];

// Narrower chips at 1280-1535 so 15 chips fit one row at 1366.
const barChip = `${chip} xl:max-2xl:px-2.5`;
const activeChip = `${barChip} data-active:bg-ink-900 data-active:text-white`;

export function FilterBar({ get, set }: { get: (key: string) => string; set: (patch: Patch) => void }) {
  const cuisine = get("cuisine");
  const openNow = get("open_only") !== "false"; // the server shows open restaurants unless told otherwise
  const vegOnly = get("veg_only") === "true";

  return (
    <div className="flex flex-wrap items-center gap-1.5 xl:max-2xl:gap-1">
      <div role="group" aria-label="Cuisine" className="no-scrollbar flex gap-1.5 max-lg:w-full max-lg:overflow-x-auto xl:max-2xl:gap-1">
        <button type="button" aria-pressed={!cuisine} onClick={() => set({ cuisine: null })} className={barChip}>
          All
        </button>
        {CUISINES.map((c) => (
          <button key={c} type="button" aria-pressed={cuisine === c} onClick={() => set({ cuisine: cuisine === c ? null : c })} className={barChip}>
            {c}
          </button>
        ))}
      </div>
      <span aria-hidden className="mx-1 hidden h-6 w-px bg-line-300 lg:block" />
      <button type="button" aria-pressed={openNow} onClick={() => set({ open_only: openNow ? "false" : null })} className={barChip}>
        Open now
      </button>
      <button type="button" aria-pressed={vegOnly} onClick={() => set({ veg_only: vegOnly ? null : "true" })} className={barChip}>
        <DietMark type="veg" />
        Veg only
      </button>
      {POPOVERS.map((p) => (
        <FilterPopover
          key={p.key}
          label={p.label}
          title={p.title ?? p.label}
          options={p.options}
          active={p.active}
          value={get(p.key)}
          onApply={(v) => set({ [p.key]: v || null })}
        />
      ))}
    </div>
  );
}

function FilterPopover({
  label,
  title,
  options,
  active,
  value,
  onApply,
}: {
  label: string;
  title: string;
  options: [string, string][];
  active: (v: string) => string;
  value: string;
  onApply: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, () => setOpen(false));
  const apply = (v: string) => {
    onApply(v);
    setOpen(false);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        data-active={value ? "" : undefined}
        aria-label={value ? `${title}: ${active(value)}` : title}
        onClick={() => {
          setDraft(value);
          setOpen(!open);
        }}
        className={activeChip}
      >
        {value ? active(value) : label}
        <ChevronDownIcon width={14} height={14} />
      </button>
      {open && (
        // From xl the popover chips sit at the right end of one row, so the panel opens leftwards.
        <div
          role="dialog"
          aria-label={title}
          className={`${popoverPanel} absolute left-0 top-full z-40 mt-2 w-64 p-4 max-md:fixed max-md:inset-x-4 max-md:top-auto max-md:w-auto xl:left-auto xl:right-0`}
        >
          <fieldset>
            <legend className="mb-3 text-body font-bold text-ink-900">{title}</legend>
            <div className="flex flex-wrap gap-2">
              {[["", "Any"] as [string, string], ...options].map(([v, text]) => (
                <label
                  key={v}
                  className={`${chip} cursor-pointer has-checked:bg-ink-900 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink-900`}
                >
                  <input type="radio" name={title} value={v} checked={draft === v} onChange={() => setDraft(v)} className="sr-only" />
                  {text}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-4 flex items-center justify-between gap-2">
            <button type="button" onClick={() => apply("")} className={btnText}>
              Clear
            </button>
            <button type="button" onClick={() => apply(draft)} className={`${btn} min-h-10 px-4 text-meta`}>
              Apply
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
