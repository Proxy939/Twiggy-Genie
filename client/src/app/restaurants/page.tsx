"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { btn, field, Nav } from "@/components/ui/nav";
import { useMe } from "@/hooks/use-me";
import { searchRestaurants } from "@/lib/api/client";
import { rupees } from "@/lib/utils/format";
import type { SearchOut } from "@/types/api";

type Filters = { q: string; cuisine: string; max_price: string; max_eta_minutes: string; veg_only: boolean };

export default function RestaurantsPage() {
  const [me] = useMe();
  const [f, setF] = useState<Filters>({ q: "", cuisine: "", max_price: "", max_eta_minutes: "", veg_only: false });
  const [data, setData] = useState<SearchOut | null>(null);
  const [error, setError] = useState("");

  async function run(filters: Filters) {
    setError("");
    const params: Record<string, string> = { limit: "20" };
    for (const [k, v] of Object.entries(filters)) if (v) params[k] = String(v);
    try {
      setData(await searchRestaurants(params));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed. Try again.");
    }
  }
  useEffect(() => {
    if (me) run(f);
  }, [me]); // first load only; the form runs later searches

  const set = (patch: Partial<Filters>) => setF({ ...f, ...patch });
  return (
    <>
      <Nav me={me} />
      <main className="mx-auto flex max-w-5xl flex-col gap-5 px-4 py-6">
        <h1 className="text-2xl font-semibold">Restaurants open now{me ? ` in ${me.profile.city}` : ""}</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(f);
          }}
          className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_1fr_auto_auto] sm:items-end"
        >
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium">Dish or restaurant</span>
            <input className={field} value={f.q} onChange={(e) => set({ q: e.target.value })} type="search" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium">Cuisine</span>
            <input className={field} value={f.cuisine} onChange={(e) => set({ cuisine: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium">Max dish price (₹)</span>
            <input className={field} type="number" min={1} value={f.max_price} onChange={(e) => set({ max_price: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium">Arrives within (min)</span>
            <input className={field} type="number" min={1} value={f.max_eta_minutes} onChange={(e) => set({ max_eta_minutes: e.target.value })} />
          </label>
          <label className="flex min-h-10 items-center gap-2">
            <input type="checkbox" checked={f.veg_only} onChange={(e) => set({ veg_only: e.target.checked })} className="accent-leaf-700" />
            Veg only
          </label>
          <button className={btn}>Search</button>
        </form>
        <p className="text-sm text-neutral-600">Dishes outside your diet or with your allergens are left out.</p>
        {error && <p role="alert" className="text-chilli-700">{error}</p>}
        <div aria-live="polite">
          {data && !data.results.length && (
            <p>
              {data.message ?? "No open restaurant matches."}
              {data.did_you_mean.length > 0 && ` Did you mean ${data.did_you_mean.map((r) => r.name).join(", ")}?`}
            </p>
          )}
          <ul className="grid gap-3 md:grid-cols-2">
            {data?.results.map((r) => (
              <li key={r.id} className="rounded-xl border border-neutral-200 p-4">
                <Link href={`/restaurants/${r.id}`} className="text-lg font-semibold hover:underline">
                  {r.name}
                </Link>
                <p className="text-sm text-neutral-600">
                  {r.cuisine} · {r.rating.toFixed(1)} rating · {r.distance_km.toFixed(1)} km · from {r.min_eta_minutes} min
                </p>
                {r.matching_dishes.length > 0 && (
                  <ul className="mt-2 text-sm">
                    {r.matching_dishes.map((d) => (
                      <li key={d.id} className="flex justify-between gap-3 py-0.5">
                        <span>{d.name}</span>
                        <span className="tabular-nums">{rupees(d.price)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </div>
      </main>
    </>
  );
}
