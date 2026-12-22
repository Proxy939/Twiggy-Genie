"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { FoodLikeCard } from "@/components/home/food-like-card";
import { HomeHeroBanner } from "@/components/home/home-hero-banner";
import { HomeSidebar } from "@/components/home/home-sidebar";
import { TrendingRow } from "@/components/home/trending-row";
import { AppHeader } from "@/components/layout/app-header";
import { CuisineTiles } from "@/components/restaurants/cuisine-tiles";
import { OrderAgain } from "@/components/restaurants/order-again";
import { ActiveOrderBar } from "@/components/tracking/active-order-bar";
import { EmptyState } from "@/components/ui/alert";
import { GenerateReveal } from "@/components/ui/generate-reveal";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  ClockIcon,
  DietMark,
  FlameIcon,
  MapPinIcon,
  SparkIcon,
  StarIcon,
} from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { btn, btnQuiet, btnText } from "@/components/ui/styles";
import { useMe } from "@/hooks/use-me";
import { listOrders, searchRestaurants } from "@/lib/api/client";
import { restaurantPhoto } from "@/lib/images";
import { CITIES, isFinal, type RestaurantLike } from "@/lib/utils/format";
import { readRecent } from "@/lib/utils/recent";
import { openGenie } from "@/stores/genie";
import type { Me, Order, SearchResult } from "@/types/api";

type SortKey = "" | "eta" | "rating" | "distance";

const SORTS: [SortKey, string, ((a: SearchResult, b: SearchResult) => number) | null][] = [
  ["", "Recommended", null],
  ["eta", "Fastest delivery", (a, b) => a.min_eta_minutes - b.min_eta_minutes],
  ["rating", "Highest rated", (a, b) => b.rating - a.rating],
  ["distance", "Nearest", (a, b) => a.distance_km - b.distance_km],
];

type QuickFilters = {
  cuisine: string;
  fast: boolean;
  topRated: boolean;
  budget: boolean;
  vegOnly: boolean;
  spicy: boolean;
  sort: SortKey;
};

const DEFAULT_FILTERS: QuickFilters = {
  cuisine: "",
  fast: false,
  topRated: false,
  budget: false,
  vegOnly: false,
  spicy: false,
  sort: "",
};

const softChip =
  "inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-line-200 bg-white px-3.5 text-xs font-bold text-ink-700 shadow-xs transition-all hover:-translate-y-0.5 hover:border-brand-500 hover:text-ink-900 aria-pressed:border-brand-500 aria-pressed:bg-brand-500 aria-pressed:text-white";

function RowHeader({ title, href }: { title: string; href?: string }) {
  return (
    <div className="mb-3.5 flex items-center justify-between gap-4">
      <h2 className="font-sans text-subhead font-extrabold tracking-tight text-ink-900 sm:text-heading">{title}</h2>
      {href && (
        <Link
          href={href}
          className="group inline-flex shrink-0 items-center gap-1.5 text-meta font-bold text-ink-700 transition-colors hover:text-brand-600"
        >
          <span>View All</span>
          <span className="inline-flex size-5 items-center justify-center rounded-full bg-brand-500 text-white transition-transform group-hover:translate-x-0.5">
            <ChevronRightIcon width={13} height={13} />
          </span>
        </Link>
      )}
    </div>
  );
}

function CardRow({
  items,
  loading = false,
  cols = "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
  showMatches = false,
}: {
  items: RestaurantLike[] | null;
  loading?: boolean;
  cols?: string;
  showMatches?: boolean;
}) {
  if (loading || !items) {
    return (
      <div aria-hidden className={`grid gap-4 ${cols}`}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex flex-col gap-2 rounded-2xl border border-line-200 bg-white p-2.5">
            <Skeleton className="aspect-4/3 rounded-xl" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3.5 w-1/2" />
          </div>
        ))}
      </div>
    );
  }
  const used = new Set<string>();
  return (
    <div className={`grid gap-4 ${cols}`}>
      {items.map((r) => {
        const photo = restaurantPhoto(r.id, r.cuisine, used);
        used.add(photo);
        return <FoodLikeCard key={r.id} r={r} photo={photo} showMatches={showMatches} />;
      })}
    </div>
  );
}

export default function HomePage() {
  const [me] = useMe(false);
  return (
    <div className="min-h-dvh bg-[#faf7f2]">
      <AppHeader me={me} />
      <main className="page-container pb-section pt-6">
        {me ? <SignedInHome me={me} /> : me === null && <SignedOutHome />}
      </main>
    </div>
  );
}

function SignedOutHome() {
  return (
    <div className="flex flex-col gap-7">
      <GenerateReveal onceKey="home-out:hero" duration={1300}>
        <HomeHeroBanner signedIn={false} />
      </GenerateReveal>

      <GenerateReveal onceKey="home-out:cuisines" delay={140} duration={1200}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CuisineTiles />
          <div className="flex flex-wrap items-center gap-1.5">
            {CITIES.map((city) => (
              <span
                key={city}
                className="inline-flex items-center gap-1 rounded-full border border-line-200 bg-white px-3 py-1 text-xs font-semibold text-ink-700"
              >
                <MapPinIcon width={12} height={12} className="text-brand-500" />
                {city}
              </span>
            ))}
          </div>
        </div>
      </GenerateReveal>

      <GenerateReveal onceKey="home-out:cta" delay={240} duration={1250}>
        <section className="flex flex-col items-start justify-between gap-5 rounded-3xl border border-line-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:p-8">
          <div>
            <h2 className="font-sans text-heading font-extrabold text-ink-900">Sign in to see live restaurants near you</h2>
            <p className="mt-1 max-w-xl text-body text-ink-600">
              Save your city, diet, and allergies once so every menu, recommendation, and Genie order matches you automatically.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2.5">
            <Link href="/login" className={btn}>
              Sign in
            </Link>
            <Link href="/signup" className={btnQuiet}>
              Create account
            </Link>
          </div>
        </section>
      </GenerateReveal>
    </div>
  );
}

function SignedInHome({ me }: { me: Me }) {
  const p = me.profile;
  const [orders, setOrders] = useState<Order[]>([]);
  const [recent, setRecent] = useState<RestaurantLike[]>([]);
  const [filters, setFilters] = useState<QuickFilters>(DEFAULT_FILTERS);
  const [topRated, setTopRated] = useState<SearchResult[] | null>(null);
  const [recommended, setRecommended] = useState<SearchResult[] | null>(null);
  const [fastPicks, setFastPicks] = useState<SearchResult[] | null>(null);
  const [budgetPicks, setBudgetPicks] = useState<SearchResult[] | null>(null);

  useEffect(() => {
    listOrders().then(setOrders, () => {});
    setRecent(readRecent());

    let live = true;
    searchRestaurants({ limit: "12" }).then((d) => live && setRecommended(d.results), () => live && setRecommended([]));
    searchRestaurants({ min_rating: "4.5", limit: "6" }).then((d) => live && setTopRated(d.results), () => live && setTopRated([]));
    searchRestaurants({ max_eta_minutes: "30", limit: "8" }).then((d) => live && setFastPicks(d.results), () => live && setFastPicks([]));
    searchRestaurants({ max_price: "300", limit: "8" }).then((d) => live && setBudgetPicks(d.results), () => live && setBudgetPicks([]));
    return () => {
      live = false;
    };
  }, []);

  const active = orders
    .filter((o) => !isFinal(o.status))
    .sort((a, b) => Date.parse(b.placed_at) - Date.parse(a.placed_at))[0];

  const hasActiveFilter =
    Boolean(filters.cuisine) || filters.fast || filters.topRated || filters.budget || filters.vegOnly || filters.spicy;

  const queryParams: Record<string, string> = {
    ...(filters.cuisine ? { cuisine: filters.cuisine } : {}),
    ...(filters.fast ? { max_eta_minutes: "30" } : {}),
    ...(filters.topRated ? { min_rating: "4.5" } : {}),
    ...(filters.budget ? { max_price: "300" } : {}),
    ...(filters.vegOnly ? { veg_only: "true" } : {}),
    ...(filters.spicy ? { min_spice: "3" } : {}),
  };

  const toggle = (key: "fast" | "topRated" | "budget" | "vegOnly" | "spicy") =>
    setFilters((prev) => ({ ...prev, [key]: !prev[key] }));

  const resetFilters = () => setFilters((prev) => ({ ...DEFAULT_FILTERS, sort: prev.sort }));

  const compare = SORTS.find(([v]) => v === filters.sort)?.[2];
  const sortList = (list: SearchResult[] | null) => (list && compare ? [...list].sort(compare) : list);

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      {/* Center Main Feed */}
      <div className="flex min-w-0 flex-col gap-7">
        {active && <ActiveOrderBar key={active.id} order={active} />}

        {/* Bright Editorial Hero Banner */}
        <GenerateReveal onceKey="home:hero" duration={1350}>
          <HomeHeroBanner city={p.city} signedIn />
        </GenerateReveal>

        {/* Interactive Cuisine Medallions + Compact Filter Pills */}
        <GenerateReveal onceKey="home:cuisines" delay={160} duration={1200}>
          <div className="flex flex-col gap-3">
            <CuisineTiles
              selected={filters.cuisine}
              onSelect={(cuisine) => setFilters((prev) => ({ ...prev, cuisine }))}
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div role="group" aria-label="Quick filters" className="no-scrollbar flex items-center gap-2 overflow-x-auto py-0.5">
                <button type="button" aria-pressed={filters.fast} onClick={() => toggle("fast")} className={softChip}>
                  <ClockIcon width={13} height={13} className={filters.fast ? "text-white" : "text-brand-500"} />
                  Under 30 min
                </button>
                <button type="button" aria-pressed={filters.topRated} onClick={() => toggle("topRated")} className={softChip}>
                  <StarIcon width={12} height={12} className={filters.topRated ? "text-white" : "text-brand-500"} />
                  Rating 4.5+
                </button>
                <button type="button" aria-pressed={filters.budget} onClick={() => toggle("budget")} className={softChip}>
                  Up to ₹300
                </button>
                <button type="button" aria-pressed={filters.vegOnly} onClick={() => toggle("vegOnly")} className={softChip}>
                  <DietMark type="veg" />
                  Pure Veg
                </button>
                <button type="button" aria-pressed={filters.spicy} onClick={() => toggle("spicy")} className={softChip}>
                  <FlameIcon width={13} height={13} className={filters.spicy ? "text-white" : "text-chilli-700"} />
                  Spicy
                </button>
                {hasActiveFilter && (
                  <button type="button" onClick={resetFilters} className={btnText}>
                    Clear filters
                  </button>
                )}
              </div>

              <label className="relative shrink-0">
                <span className="sr-only">Sort restaurants</span>
                <select
                  value={filters.sort}
                  onChange={(e) => setFilters((prev) => ({ ...prev, sort: e.target.value as SortKey }))}
                  className={`${softChip} cursor-pointer appearance-none pr-8`}
                >
                  {SORTS.map(([v, label]) => (
                    <option key={v} value={v}>
                      {`Sort: ${label}`}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon width={13} height={13} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-600" />
              </label>
            </div>
          </div>
        </GenerateReveal>

        {hasActiveFilter ? (
          <FilteredFeed
            city={p.city}
            query={queryParams}
            sort={filters.sort}
            showMatches={filters.budget || filters.fast || filters.spicy}
            onClear={resetFilters}
          />
        ) : (
          <>
            {/* Section 1: Based On The Type Of Food You Like (4-col airy cards) */}
            <GenerateReveal onceKey="home:recommended" delay={240} duration={1250}>
              <section>
                <RowHeader title="Based on the food you like" href="/restaurants" />
                <CardRow items={sortList(recommended)?.slice(0, 4) ?? null} loading={!recommended} />
              </section>
            </GenerateReveal>

            {/* Section 2: Top Rated / Trending Orders (3-card spotlight row with orange featured center card) */}
            <section>
              <RowHeader title="Top rated" href="/restaurants?min_rating=4.5" />
              <TrendingRow items={topRated} city={p.city} />
            </section>

            {/* Section 3: Fastest Delivery Near You */}
            {(!fastPicks || fastPicks.length > 0) && (
              <section>
                <RowHeader title="Fastest delivery near you" href="/restaurants?max_eta_minutes=30" />
                <CardRow
                  items={fastPicks ? [...fastPicks].sort((a, b) => a.min_eta_minutes - b.min_eta_minutes).slice(0, 4) : null}
                  loading={!fastPicks}
                  showMatches
                />
              </section>
            )}

            {/* Section 4: Pocket-Friendly Under ₹300 */}
            {(!budgetPicks || budgetPicks.length > 0) && (
              <section>
                <RowHeader title="Pocket-friendly under ₹300" href="/restaurants?max_price=300" />
                <CardRow items={budgetPicks?.slice(0, 4) ?? null} loading={!budgetPicks} showMatches />
              </section>
            )}

            {/* Recently viewed */}
            {recent.length > 0 && (
              <section>
                <RowHeader title="Recently viewed" />
                <CardRow items={recent.slice(0, 4)} />
              </section>
            )}

            <OrderAgain orders={orders} />
          </>
        )}
      </div>

      {/* Right Sticky Sidebar: Genie Pass + Your Address + Live Order Menu Cart */}
      <GenerateReveal onceKey="home:sidebar" delay={180} duration={1250} className="xl:sticky xl:top-[calc(var(--spacing-header)+1rem)] xl:self-start">
        <HomeSidebar me={me} />
      </GenerateReveal>
    </div>
  );
}

function FilteredFeed({
  city,
  query,
  sort,
  showMatches,
  onClear,
}: {
  city: string;
  query: Record<string, string>;
  sort: SortKey;
  showMatches: boolean;
  onClear: () => void;
}) {
  const key = new URLSearchParams(query).toString();
  const [state, setState] = useState<{ key: string; items: SearchResult[] } | null>(null);

  useEffect(() => {
    let live = true;
    searchRestaurants({ ...Object.fromEntries(new URLSearchParams(key)), limit: "20" }).then(
      (d) => live && setState({ key, items: d.results }),
      () => live && setState({ key, items: [] }),
    );
    return () => {
      live = false;
    };
  }, [key]);

  const loading = state?.key !== key;
  const compare = SORTS.find(([v]) => v === sort)?.[2];
  const items = state && !loading ? (compare ? [...state.items].sort(compare) : state.items) : null;
  const title = query.cuisine ? `${query.cuisine} in ${city}` : `Filtered picks in ${city}`;

  return (
    <section>
      <RowHeader title={title} href={`/restaurants?${key}`} />
      {!loading && items && items.length === 0 ? (
        <EmptyState
          title="No open restaurants match that combination."
          body="Try clearing a filter, or ask Genie to find a dish for you."
          action={
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={onClear} className={btnQuiet}>
                Reset filters
              </button>
              <button type="button" onClick={() => openGenie()} className={btn}>
                <SparkIcon width={15} height={15} />
                Ask Genie
              </button>
            </div>
          }
        />
      ) : (
        <CardRow items={items} loading={loading} showMatches={showMatches} />
      )}
    </section>
  );
}
