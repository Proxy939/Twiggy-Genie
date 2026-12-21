"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ClockIcon, DietMark, SearchIcon, SparkIcon, StarIcon } from "@/components/ui/icons";
import { btn, Nav } from "@/components/ui/nav";
import { useMe } from "@/hooks/use-me";
import { searchRestaurants } from "@/lib/api/client";
import { CUISINES, priceBand, rupees } from "@/lib/utils/format";
import type { SearchOut } from "@/types/api";

type Filters = { q: string; cuisine: string; max_price: string; max_eta_minutes: string; veg_only: boolean };

const EMPTY: Filters = { q: "", cuisine: "", max_price: "", max_eta_minutes: "", veg_only: false };

export default function RestaurantsPage() {
  const [me] = useMe();
  const [f, setF] = useState<Filters>(EMPTY);
  const [data, setData] = useState<SearchOut | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function run(filters: Filters) {
    setError("");
    setLoading(true);
    const params: Record<string, string> = { limit: "20" };
    for (const [k, v] of Object.entries(filters)) if (v) params[k] = String(v);
    try {
      setData(await searchRestaurants(params));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed. Try again.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (me) run(f);
  }, [me]); // first load only; form submit and pill clicks run later searches

  const set = (patch: Partial<Filters>) => setF((prev) => ({ ...prev, ...patch }));

  function pickCuisine(cuisine: string) {
    const next = { ...f, cuisine: f.cuisine === cuisine ? "" : cuisine };
    setF(next);
    run(next);
  }

  function toggleVeg() {
    const next = { ...f, veg_only: !f.veg_only };
    setF(next);
    run(next);
  }

  const hasFilters = Boolean(f.q || f.cuisine || f.max_price || f.max_eta_minutes || f.veg_only);

  return (
    <div className="min-h-dvh bg-surface-50/50">
      <Nav me={me} />
      <main className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-[-0.02em] text-ink-900">
              Restaurants open now{me ? ` in ${me.profile.city}` : ""}
            </h1>
            <p className="mt-1 text-sm text-ink-600">
              Dishes outside your diet or with your allergies are filtered out automatically.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-surface-100 px-4 text-sm font-semibold text-ink-900 transition-colors hover:bg-line-200"
          >
            <SparkIcon width={15} height={15} className="text-brand-600" />
            Ask Genie instead
          </Link>
        </div>

        <section aria-label="Search and filters" className="flex flex-col gap-3 rounded-2xl border border-line-200 bg-white p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(f);
            }}
            className="grid grid-cols-2 gap-2.5 md:grid-cols-[2fr_1fr_1fr_auto_auto] md:items-end"
          >
            <label className="col-span-2 flex flex-col gap-1 md:col-span-1">
              <span className="text-xs font-semibold text-ink-600">Dish or restaurant</span>
              <div className="flex min-h-11 items-center gap-2 rounded-full bg-surface-100 px-3.5 focus-within:bg-white focus-within:ring-2 focus-within:ring-ink-900">
                <SearchIcon width={16} height={16} className="shrink-0 text-ink-500" />
                <input
                  value={f.q}
                  onChange={(e) => set({ q: e.target.value })}
                  type="search"
                  placeholder="Search dosa, biryani, paneer…"
                  className="w-full bg-transparent text-[15px] text-ink-900 placeholder:text-ink-500 focus:outline-none"
                />
              </div>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-ink-600">Max dish price (₹)</span>
              <input
                type="number"
                min={1}
                placeholder="Any"
                value={f.max_price}
                onChange={(e) => set({ max_price: e.target.value })}
                className="min-h-11 rounded-full bg-surface-100 px-4 text-[15px] tabular-nums text-ink-900 placeholder:text-ink-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink-900"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-ink-600">Arrives within (min)</span>
              <input
                type="number"
                min={1}
                placeholder="Any"
                value={f.max_eta_minutes}
                onChange={(e) => set({ max_eta_minutes: e.target.value })}
                className="min-h-11 rounded-full bg-surface-100 px-4 text-[15px] tabular-nums text-ink-900 placeholder:text-ink-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink-900"
              />
            </label>

            <button
              type="button"
              aria-pressed={f.veg_only}
              onClick={toggleVeg}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line-200 bg-white px-4 text-sm font-semibold text-ink-900 transition-colors hover:bg-surface-50 aria-pressed:border-leaf-700 aria-pressed:bg-leaf-50 aria-pressed:text-leaf-700"
            >
              <DietMark type="veg" />
              <span>Veg only</span>
            </button>

            <button type="submit" className={btn}>
              Search
            </button>
          </form>

          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pt-1" role="group" aria-label="Filter by cuisine">
            <button
              type="button"
              onClick={() => pickCuisine("")}
              aria-pressed={f.cuisine === ""}
              className="shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors aria-pressed:bg-ink-900 aria-pressed:text-white aria-[pressed=false]:bg-surface-100 aria-[pressed=false]:text-ink-900 aria-[pressed=false]:hover:bg-line-200"
            >
              All cuisines
            </button>
            {CUISINES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => pickCuisine(c)}
                aria-pressed={f.cuisine === c}
                className="shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors aria-pressed:bg-ink-900 aria-pressed:text-white aria-[pressed=false]:bg-surface-100 aria-[pressed=false]:text-ink-900 aria-[pressed=false]:hover:bg-line-200"
              >
                {c}
              </button>
            ))}
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setF(EMPTY);
                  run(EMPTY);
                }}
                className="ml-auto shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold text-brand-600 hover:bg-brand-50"
              >
                Reset filters
              </button>
            )}
          </div>
        </section>

        {error && (
          <p role="alert" className="rounded-xl bg-chilli-50 px-4 py-3 text-sm font-medium text-chilli-700">
            {error}
          </p>
        )}

        <div aria-live="polite" className="flex flex-col gap-3">
          {data && (
            <div className="flex items-center justify-between text-sm text-ink-600">
              <span className="tabular-nums">
                {loading ? "Updating…" : `${data.results.length} restaurant${data.results.length === 1 ? "" : "s"}`}
              </span>
            </div>
          )}

          {data && !data.results.length && (
            <div className="rounded-2xl border border-line-200 bg-white p-6 text-[15px] text-ink-700">
              <p className="font-semibold text-ink-900">{data.message ?? "No open restaurant matches these filters."}</p>
              {data.did_you_mean.length > 0 && (
                <p className="mt-1 text-sm text-ink-600">
                  Did you mean {data.did_you_mean.map((r) => r.name).join(", ")}?
                </p>
              )}
            </div>
          )}

          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {data?.results.map((r) => (
              <li
                key={r.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-line-200 bg-white p-4 transition-colors hover:border-ink-900/40"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/restaurants/${r.id}`}
                        className="text-[17px] font-bold tracking-[-0.015em] text-ink-900 hover:text-brand-600"
                      >
                        {r.name}
                      </Link>
                      <p className="mt-0.5 text-sm text-ink-600">
                        {r.cuisine} · {priceBand(r.price_band)} · {r.distance_km.toFixed(1)} km
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-100 px-2.5 py-1 text-xs font-bold tabular-nums text-ink-900">
                      <StarIcon width={12} height={12} className="text-ink-900" />
                      {r.rating.toFixed(1)}
                    </span>
                  </div>

                  <p className="flex items-center gap-1.5 text-xs font-semibold tabular-nums text-ink-700">
                    <ClockIcon width={13} height={13} className="text-ink-500" />
                    <span>From {r.min_eta_minutes} min</span>
                    <span aria-hidden className="text-ink-500">·</span>
                    <span className="font-normal text-ink-600">{r.open_hours}</span>
                  </p>

                  {r.matching_dishes.length > 0 && (
                    <ul className="mt-1 divide-y divide-line-200 border-t border-line-200 pt-1 text-sm">
                      {r.matching_dishes.slice(0, 3).map((d) => (
                        <li key={d.id} className="flex items-center justify-between gap-2 py-1.5">
                          <span className="flex min-w-0 items-center gap-2 text-ink-800">
                            <DietMark type={d.veg_type} />
                            <span className="truncate">{d.name}</span>
                          </span>
                          <span className="shrink-0 font-semibold tabular-nums text-ink-900">{rupees(d.price)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <Link
                  href={`/restaurants/${r.id}`}
                  className="inline-flex min-h-9 items-center justify-center rounded-full bg-surface-100 px-4 text-sm font-semibold text-ink-900 transition-colors hover:bg-ink-900 hover:text-white"
                >
                  View menu
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </main>
    </div>
  );
}
