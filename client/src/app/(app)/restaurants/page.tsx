"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AppHeader } from "@/components/layout/app-header";
import { FILTER_KEYS, FilterBar, type Patch } from "@/components/restaurants/filter-bar";
import { RestaurantGrid } from "@/components/restaurants/restaurant-grid";
import { EmptyState, InlineAlert } from "@/components/ui/alert";
import { GenerateReveal } from "@/components/ui/generate-reveal";
import { ChevronDownIcon } from "@/components/ui/icons";
import { btnQuiet, btnText, chip } from "@/components/ui/styles";
import { useMe } from "@/hooks/use-me";
import { searchRestaurants } from "@/lib/api/client";
import { openGenie } from "@/stores/genie";
import type { Me, SearchOut, SearchResult } from "@/types/api";

// Client-side orderings of the returned list; "" keeps the server's ranking.
const SORTS: [string, string, ((a: SearchResult, b: SearchResult) => number) | null][] = [
  ["", "Recommended", null],
  ["rating", "Rating", (a, b) => b.rating - a.rating],
  ["eta", "Fastest delivery", (a, b) => a.min_eta_minutes - b.min_eta_minutes],
  ["distance", "Nearest", (a, b) => a.distance_km - b.distance_km],
];

const Title = ({ children }: { children: string }) => <h1 className="line-clamp-2 break-words text-title font-bold text-ink-900">{children}</h1>;

export default function RestaurantsPage() {
  const [me] = useMe();
  return (
    <div className="min-h-dvh bg-cream">
      <AppHeader me={me} />
      {/* useSearchParams needs a Suspense boundary, or the static build fails. */}
      <Suspense
        fallback={
          <main className="page-container pt-8">
            <Title>Restaurants</Title>
          </main>
        }
      >
        <RestaurantListing me={me} />
      </Suspense>
    </div>
  );
}

function RestaurantListing({ me }: { me: Me | null | undefined }) {
  const router = useRouter();
  const params = useSearchParams();
  const get = (k: string) => params.get(k) ?? "";
  const q = get("q");
  const sort = get("sort");
  const api = new URLSearchParams(params);
  api.delete("sort");
  const apiKey = api.toString(); // sorting is local, so it does not refetch
  const [result, setResult] = useState<{ key: string; data?: SearchOut; error?: string } | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!me) return;
    let live = true;
    searchRestaurants({ ...Object.fromEntries(new URLSearchParams(apiKey)), limit: "20" }).then(
      (data) => live && setResult({ key: apiKey, data }),
      (e) => live && setResult({ key: apiKey, error: e instanceof Error ? e.message : "Search failed." }),
    );
    return () => {
      live = false;
    };
  }, [me, apiKey, retry]);

  function set(patch: Patch) {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    const s = next.toString();
    router.replace(s ? `/restaurants?${s}` : "/restaurants", { scroll: false });
  }

  const loading = result?.key !== apiKey;
  const data = loading ? null : result?.data;
  const compare = SORTS.find(([v]) => v === sort)?.[2];
  const items = data ? (compare ? [...data.results].sort(compare) : data.results) : null;
  const count = data?.results.length ?? 0;
  const cuisine = get("cuisine");
  const title = q ? `Results for "${q}"` : cuisine ? `${cuisine} restaurants` : me ? `Restaurants in ${me.profile.city}` : "Restaurants";

  return (
    <main className="page-container pb-section pt-8">
      <GenerateReveal duration={1200}>
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <Title>{title}</Title>
            <div className="mt-1 flex min-h-9 items-center gap-2">
              <p aria-live="polite" className="text-body tabular-nums text-ink-600">
                {loading ? "Searching…" : data ? `${count} restaurant${count === 1 ? "" : "s"}${get("open_only") === "false" ? "" : " open now"}` : ""}
              </p>
              {FILTER_KEYS.some(get) && (
                <button type="button" onClick={() => set(Object.fromEntries(FILTER_KEYS.map((k) => [k, null])))} className={btnText}>
                  Clear all
                </button>
              )}
            </div>
          </div>
          <label className="relative">
            <span className="sr-only">Sort by</span>
            <select
              value={sort}
              onChange={(e) => set({ sort: e.target.value || null })}
              className={`${chip} cursor-pointer appearance-none pr-9`}
            >
              {SORTS.map(([v, label]) => (
                <option key={v} value={v}>
                  {`Sort: ${label}`}
                </option>
              ))}
            </select>
            <ChevronDownIcon width={14} height={14} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-900" />
          </label>
        </div>
      </GenerateReveal>

      <div className="sticky top-header z-20 -mx-gutter mt-4 mb-6 border-y-2 border-ink-900 bg-cream/95 px-gutter py-3 backdrop-blur-sm">
        <FilterBar get={get} set={set} />
      </div>

      {result?.error && !loading ? (
        <InlineAlert
          tone="error"
          action={
            <button type="button" onClick={() => setRetry((n) => n + 1)} className={btnText}>
              Try again
            </button>
          }
        >
          {result.error}
        </InlineAlert>
      ) : data && count === 0 ? (
        <EmptyState
          title="No restaurants match these filters."
          body={
            <>
              {data.message && <span className="block">{data.message}</span>}
              {data.did_you_mean.length > 0 && (
                <span className="mt-1 block">
                  Did you mean{" "}
                  {data.did_you_mean.map((r, i) => (
                    <span key={r.id}>
                      {i > 0 && ", "}
                      <Link href={`/restaurants/${r.id}`} className="font-semibold text-ink-900 underline underline-offset-2">
                        {r.name}
                      </Link>
                    </span>
                  ))}
                  ?
                </span>
              )}
            </>
          }
          action={
            <div className="mt-2 flex flex-wrap gap-2">
              {params.size > 0 && (
                <button type="button" onClick={() => router.replace("/restaurants", { scroll: false })} className={btnQuiet}>
                  Clear filters
                </button>
              )}
              <button type="button" onClick={() => openGenie(q || undefined)} className={btnText}>
                Ask Genie
              </button>
            </div>
          }
        />
      ) : (
        <RestaurantGrid items={items} loading={loading} showMatches={Boolean(q || get("max_price"))} />
      )}
    </main>
  );
}
