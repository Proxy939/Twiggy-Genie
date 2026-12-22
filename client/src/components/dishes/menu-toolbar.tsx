"use client";
import { SearchIcon } from "@/components/ui/icons";
import { chip, field } from "@/components/ui/styles";

export type MenuFilters = { q: string; suits: boolean; veg: boolean; jain: boolean };
export const NO_FILTERS: MenuFilters = { q: "", suits: false, veg: false, jain: false };

const TOGGLES = [
  ["suits", "Suits you"],
  ["veg", "Veg only"],
  ["jain", "Jain friendly"],
] as const;

/** Name search plus three toggles, all applied in the browser to the menu already loaded. */
export function MenuToolbar({ value, onChange }: { value: MenuFilters; onChange: (v: MenuFilters) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative w-full sm:w-72">
        <SearchIcon width={16} height={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-500" />
        <label htmlFor="menu-search" className="sr-only">
          Search this menu
        </label>
        <input
          id="menu-search"
          type="search"
          value={value.q}
          onChange={(e) => onChange({ ...value, q: e.target.value })}
          placeholder="Search this menu"
          className={`${field} pl-10`}
        />
      </div>
      <div role="group" aria-label="Filter dishes" className="flex flex-wrap gap-2">
        {TOGGLES.map(([key, label]) => (
          <button key={key} type="button" aria-pressed={value[key]} onClick={() => onChange({ ...value, [key]: !value[key] })} className={chip}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
