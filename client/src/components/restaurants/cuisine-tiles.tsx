"use client";
import Link from "next/link";
import { Photo } from "@/components/ui/photo";
import { cuisinePhoto } from "@/lib/images";
import { CUISINES } from "@/lib/utils/format";

/**
 * DoorDash / Uber Eats tactile cuisine medallion strip.
 * When `onSelect` is passed (on /home), clicking filters in-place; otherwise links to /restaurants?cuisine=...
 */
export function CuisineTiles({
  selected = "",
  onSelect,
}: {
  selected?: string;
  onSelect?: (cuisine: string) => void;
}) {
  return (
    <nav aria-label="Cuisines">
      <ul className="no-scrollbar -mx-gutter flex items-start gap-3 overflow-x-auto px-gutter py-1 md:mx-0 md:px-0">
        {onSelect && (
          <li className="shrink-0">
            <button
              type="button"
              aria-pressed={selected === ""}
              onClick={() => onSelect("")}
              className="group flex w-22 flex-col items-center gap-2 text-center focus:outline-none sm:w-24"
            >
              <span
                className={`relative flex size-17 items-center justify-center overflow-hidden rounded-2xl border-2 border-ink-900 transition-all duration-200 group-hover:-translate-y-1 sm:size-19 ${
                  selected === ""
                    ? "bg-brand-500 shadow-card ring-3 ring-ink-900/15"
                    : "bg-white shadow-btn group-hover:bg-surface-50"
                }`}
              >
                <span className="font-display text-heading text-ink-900">ALL</span>
              </span>
              <span
                className={`w-full truncate text-meta leading-tight ${
                  selected === "" ? "font-bold text-ink-900 underline decoration-2 underline-offset-4" : "font-semibold text-ink-700"
                }`}
              >
                All Eats
              </span>
            </button>
          </li>
        )}

        {CUISINES.map((c) => {
          const active = selected === c;
          const inner = (
            <>
              <span
                className={`relative block size-17 overflow-hidden rounded-2xl border-2 border-ink-900 transition-all duration-200 group-hover:-translate-y-1 sm:size-19 ${
                  active ? "ring-3 ring-brand-500 shadow-card" : "shadow-btn"
                }`}
              >
                <Photo
                  src={cuisinePhoto(c)}
                  alt=""
                  sizes="5rem"
                  className="size-full [&_img]:transition-transform [&_img]:duration-300 group-hover:[&_img]:scale-110"
                />
              </span>
              <span
                className={`w-full truncate text-meta leading-tight ${
                  active ? "font-bold text-ink-900 underline decoration-brand-500 decoration-2 underline-offset-4" : "font-semibold text-ink-800 group-hover:text-ink-900"
                }`}
              >
                {c}
              </span>
            </>
          );

          return (
            <li key={c} className="shrink-0">
              {onSelect ? (
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelect(active ? "" : c)}
                  className="group flex w-22 flex-col items-center gap-2 text-center focus:outline-none sm:w-24"
                >
                  {inner}
                </button>
              ) : (
                <Link
                  href={`/restaurants?cuisine=${encodeURIComponent(c)}`}
                  className="group flex w-22 flex-col items-center gap-2 text-center sm:w-24"
                >
                  {inner}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
