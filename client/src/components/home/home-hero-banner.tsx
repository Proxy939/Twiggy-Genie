"use client";
import Link from "next/link";
import { ArrowRightIcon, CheckIcon, SparkIcon } from "@/components/ui/icons";
import { Photo } from "@/components/ui/photo";
import { allergenLabel, dietLabel, rupees } from "@/lib/utils/format";
import { openGenie } from "@/stores/genie";
import type { Profile } from "@/types/api";

/**
 * Bright editorial hero banner inspired by modern food-delivery dashboards:
 * Light warm surface, bold orange display headline, starburst "FREE delivery" badge,
 * inline Genie Pass diet/safety strip for signed-in users, and circular plated food photography.
 */
export function HomeHeroBanner({ city, profile, signedIn }: { city?: string; profile?: Profile; signedIn: boolean }) {
  return (
    <section
      aria-label="Featured menu highlight"
      className="relative overflow-hidden rounded-3xl border border-line-200 bg-linear-to-r from-white via-[#fffaf2] to-[#ffe8cc] p-6 shadow-xs sm:p-8"
    >
      <div className="relative z-10 flex max-w-xl flex-col items-start gap-3">
        <p className="text-meta font-semibold tracking-wide text-ink-600">
          {city ? `Fresh kitchens open in ${city}` : "Deal of the day · ₹0 delivery fee"}
        </p>
        <h1 className="font-display text-title leading-[1.12] text-brand-500 sm:text-display">
          Let&apos;s explore today&apos;s menu
        </h1>
        <p className="max-w-md text-body text-ink-600">
          Browse top-rated restaurants near you or let Genie build a diet-safe cart in seconds.
        </p>

        <div className="mt-1 flex flex-wrap items-center gap-2.5">
          <Link
            href="/restaurants"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-5 text-meta font-bold text-white shadow-xs transition-all hover:-translate-y-0.5 hover:bg-brand-600"
          >
            Check Menu
            <ArrowRightIcon width={15} height={15} />
          </Link>
          {signedIn ? (
            <button
              type="button"
              onClick={() => openGenie()}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line-300 bg-white px-4 text-meta font-bold text-ink-900 shadow-xs transition-all hover:-translate-y-0.5 hover:border-brand-500 hover:text-brand-600"
            >
              <SparkIcon width={15} height={15} className="text-brand-500" />
              Ask Genie
            </button>
          ) : (
            <Link
              href="/genie"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line-300 bg-white px-4 text-meta font-bold text-ink-900 shadow-xs transition-all hover:-translate-y-0.5 hover:border-brand-500 hover:text-brand-600"
            >
              <SparkIcon width={15} height={15} className="text-brand-500" />
              Ask Genie
            </Link>
          )}
        </div>

        {/* Compact Genie Pass diet, safety & quick links bar (replaces separate right sidebar) */}
        {signedIn && profile && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-leaf-50 px-2.5 py-1 font-bold text-leaf-700">
              <CheckIcon width={11} height={11} />
              {dietLabel(profile.diet)}
            </span>
            <span className="inline-flex items-center rounded-full border border-line-200 bg-white/90 px-2.5 py-1 font-semibold text-ink-700">
              {profile.allergens.length > 0
                ? `No ${profile.allergens.map(allergenLabel).join(", ")}`
                : "No allergies set"}
            </span>
            <span className="inline-flex items-center rounded-full border border-line-200 bg-white/90 px-2.5 py-1 font-semibold tabular-nums text-ink-700">
              {profile.default_budget_inr ? `Budget ${rupees(profile.default_budget_inr)}` : "₹0 delivery"}
            </span>
            <Link
              href="/profile"
              className="font-bold text-brand-600 underline-offset-2 hover:underline"
            >
              Edit diet
            </Link>
            <span aria-hidden className="text-ink-400">·</span>
            <Link
              href="/profile#orders"
              className="font-bold text-ink-700 underline-offset-2 hover:text-brand-600 hover:underline"
            >
              Past orders
            </Link>
          </div>
        )}
      </div>

      {/* Playful orange starburst "FREE delivery" badge */}
      <div
        aria-hidden
        className="pointer-events-none absolute top-5 right-64 z-10 hidden rotate-12 md:flex md:size-22 md:items-center md:justify-center lg:right-76"
      >
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full text-brand-500 drop-shadow-xs">
          <polygon
            fill="currentColor"
            points="50,2 60,18 78,10 78,28 96,32 86,48 98,64 80,70 84,88 66,84 56,98 44,84 26,92 26,74 8,70 18,54 4,38 22,32 18,14 36,18"
          />
        </svg>
        <span className="relative text-center text-[11px] leading-tight font-extrabold uppercase tracking-tight text-white">
          FREE
          <br />
          delivery
        </span>
      </div>

      {/* Bright circular plated food photography on the right */}
      <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 hidden w-80 overflow-hidden md:block lg:w-96">
        <div className="absolute -top-6 right-28 size-52 overflow-hidden rounded-full border-6 border-white shadow-md">
          <Photo src="/food/thali.jpg" alt="" sizes="14rem" priority className="size-full" />
        </div>
        <div className="absolute -right-8 -bottom-10 size-56 overflow-hidden rounded-full border-6 border-white shadow-md">
          <Photo src="/food/chicken-biryani.jpg" alt="" sizes="15rem" priority className="size-full" />
        </div>
        <div className="absolute right-44 -bottom-8 size-28 overflow-hidden rounded-full border-4 border-white shadow-sm">
          <Photo src="/food/dosa.jpg" alt="" sizes="8rem" className="size-full" />
        </div>
      </div>
    </section>
  );
}
