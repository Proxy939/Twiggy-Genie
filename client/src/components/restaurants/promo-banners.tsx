"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRightIcon, ClockIcon, SparkIcon } from "@/components/ui/icons";
import { Photo } from "@/components/ui/photo";
import { openGenie } from "@/stores/genie";

const CRAVING_CHIPS = [
  "Spicy veg under ₹300 in 30 min",
  "Top-rated biryani near me",
  "Quick South Indian breakfast",
  "Sweet dessert under ₹200",
] as const;

/**
 * Vibrant DoorDash / Uber Eats merchandising spotlight:
 * Left: Interactive Genie AI Craving Launcher (type or tap a chip to launch Genie immediately).
 * Right: Bright split-photo promo cards (₹0 Delivery Fee + 30-Min Express) with zero muddy dark overlays.
 */
export function PromoBanners({ signedIn }: { signedIn: boolean }) {
  const router = useRouter();
  const [craving, setCraving] = useState("");

  function launchGenie(promptText: string) {
    const clean = promptText.trim();
    if (signedIn) {
      openGenie(clean);
      setCraving("");
    } else {
      router.push("/genie");
    }
  }

  return (
    <section aria-label="Ways to order" className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left 7 cols: Interactive Genie Craving Launcher */}
      <div className="relative isolate flex flex-col justify-between gap-4 overflow-hidden rounded-banner border-2 border-ink-900 bg-sky-500 p-5 text-white shadow-card sm:p-6 lg:col-span-7">
        {/* Decorative floating food medallions on sm+ */}
        <div aria-hidden className="pointer-events-none absolute -top-4 -right-4 hidden sm:flex sm:items-center sm:gap-2 opacity-95">
          <div className="size-24 rotate-6 overflow-hidden rounded-full border-3 border-ink-900 shadow-btn">
            <Photo src="/food/thali.jpg" alt="" sizes="6rem" priority className="size-full" />
          </div>
        </div>

        <div className="flex max-w-xl flex-col gap-2 sm:pr-24">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border-2 border-ink-900 bg-saffron-500 px-3 py-0.5 text-xs font-bold uppercase tracking-wide text-ink-900">
            <SparkIcon width={13} height={13} />
            AI Food Concierge
          </span>
          <h2 className="text-heading text-white sm:text-title">Order by chatting with Genie</h2>
          <p className="text-body text-white/95">
            Tell Genie your craving, budget, and timing. It checks your diet &amp; allergies, builds your cart, and asks before placing.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            launchGenie(craving);
          }}
          className="flex flex-wrap items-center gap-2 rounded-full border-2 border-ink-900 bg-white p-1.5 pl-4 shadow-btn"
        >
          <SparkIcon width={16} height={16} className="shrink-0 text-brand-500" />
          <label htmlFor="home-genie-input" className="sr-only">
            Tell Genie what you feel like eating
          </label>
          <input
            id="home-genie-input"
            type="text"
            value={craving}
            onChange={(e) => setCraving(e.target.value)}
            placeholder="Try “Spicy dinner under ₹300 arriving in 30 min”…"
            className="min-h-9 min-w-0 flex-1 bg-transparent text-body text-ink-900 placeholder:text-ink-500 focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border-2 border-ink-900 bg-brand-500 px-4 font-display text-meta uppercase tracking-wide text-ink-900 transition-colors hover:bg-[#ff9a2e]"
          >
            Ask Genie
            <ArrowRightIcon width={15} height={15} />
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-1.5">
          {CRAVING_CHIPS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => launchGenie(prompt)}
              className="rounded-full border-[1.5px] border-ink-900 bg-white/95 px-3 py-1 text-xs font-bold text-ink-900 transition-all hover:-translate-y-0.5 hover:bg-saffron-500"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Right 5 cols: Stacked / side-by-side vibrant DoorDash-style promo cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
        {/* Card A: ₹0 Delivery Fee */}
        <div className="relative flex items-center justify-between gap-4 overflow-hidden rounded-banner border-2 border-ink-900 bg-brand-500 p-5 shadow-card">
          <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
            <span className="rounded-full border-2 border-ink-900 bg-white px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-ink-900">
              ₹0 Delivery Fee
            </span>
            <h2 className="text-heading leading-tight text-ink-900">Free delivery on every order</h2>
            <p className="text-meta font-medium text-ink-900/85">Demo mode — pay on delivery with zero hidden fees.</p>
            <Link
              href="/restaurants"
              className="mt-1 inline-flex min-h-9 items-center gap-1.5 rounded-full border-2 border-ink-900 bg-white px-4 text-meta font-bold text-ink-900 shadow-btn transition-all hover:-translate-y-0.5 hover:bg-surface-50"
            >
              Browse restaurants
              <ArrowRightIcon width={14} height={14} />
            </Link>
          </div>
          <div className="size-24 shrink-0 overflow-hidden rounded-2xl border-2 border-ink-900 bg-white shadow-btn sm:size-26">
            <Photo src="/food/chicken-biryani.jpg" alt="" sizes="7rem" priority className="size-full" />
          </div>
        </div>

        {/* Card B: Fast 30-Min Express Picks */}
        <div className="relative flex items-center justify-between gap-4 overflow-hidden rounded-banner border-2 border-ink-900 bg-white p-5 shadow-card">
          <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border-2 border-ink-900 bg-leaf-50 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-leaf-700">
              <ClockIcon width={12} height={12} />
              Express Kitchens
            </span>
            <h2 className="text-heading leading-tight text-ink-900">Meals in 30 min or less</h2>
            <p className="text-meta text-ink-600">Hot dishes from nearby kitchens ready right now.</p>
            <Link
              href="/restaurants?max_eta_minutes=30"
              className="mt-1 inline-flex min-h-9 items-center gap-1.5 rounded-full border-2 border-ink-900 bg-ink-900 px-4 text-meta font-bold text-white shadow-btn transition-all hover:-translate-y-0.5 hover:bg-ink-700"
            >
              Fast picks
              <ArrowRightIcon width={14} height={14} />
            </Link>
          </div>
          <div className="size-24 shrink-0 overflow-hidden rounded-2xl border-2 border-ink-900 bg-surface-50 shadow-btn sm:size-26">
            <Photo src="/food/dosa.jpg" alt="" sizes="7rem" className="size-full" />
          </div>
        </div>
      </div>
    </section>
  );
}
