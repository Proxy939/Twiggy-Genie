"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CartPanel } from "@/components/cart/cart-panel";
import { ArrowLeftIcon, ClockIcon, DietMark, PlusIcon, SearchIcon, SparkIcon, StarIcon } from "@/components/ui/icons";
import { btn, Nav } from "@/components/ui/nav";
import { useMe } from "@/hooks/use-me";
import { addToCart, ApiError, getCart, getMenu } from "@/lib/api/client";
import { allergenLabel, priceBand, rupees } from "@/lib/utils/format";
import type { Cart, MenuOut } from "@/types/api";

type MenuTab = "all" | "allowed" | "veg";

export default function MenuPage() {
  const { id } = useParams<{ id: string }>();
  const [me] = useMe();
  const [menu, setMenu] = useState<MenuOut | null>(null);
  const [cart, setCart] = useState<Cart | null>(null);
  const [tab, setTab] = useState<MenuTab>("all");
  const [q, setQ] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [conflictDishId, setConflictDishId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!me) return;
    getMenu(id).then(setMenu, (e) => setError(e.message));
    getCart().then(setCart).catch(() => {});
  }, [me, id]);

  async function add(dishId: string, replaceCart = false) {
    setBusyId(dishId);
    setNotice("");
    setConflictDishId(null);
    try {
      const updated = await addToCart(dishId, 1, replaceCart);
      setCart(updated);
    } catch (e) {
      if (e instanceof ApiError && e.code === "E_CART_CONFLICT") {
        setConflictDishId(dishId);
        setNotice(e.message);
      } else {
        setNotice(e instanceof Error ? e.message : "Couldn't add that dish.");
      }
    } finally {
      setBusyId(null);
    }
  }

  const r = menu?.restaurant;
  const query = q.trim().toLowerCase();
  const dishes = (menu?.dishes ?? []).filter((d) => {
    if (tab === "allowed" && !d.allowed_for_you) return false;
    if (tab === "veg" && d.veg_type !== "veg") return false;
    if (query && !d.name.toLowerCase().includes(query)) return false;
    return true;
  });

  const inCartQty = (dishId: string) => cart?.items.find((i) => i.dish_id === dishId)?.quantity ?? 0;

  return (
    <div className="flex min-h-dvh flex-col bg-surface-50/50">
      <Nav me={me} />
      <div className="mx-auto flex w-full max-w-7xl flex-1">
        <main className="flex min-w-0 flex-1 flex-col gap-5 px-4 py-6 pb-24 sm:px-6 lg:pb-8">
          <Link
            href="/restaurants"
            className="inline-flex self-start items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-ink-900 border border-line-200 hover:bg-surface-100"
          >
            <ArrowLeftIcon width={15} height={15} />
            All restaurants
          </Link>

          {error && (
            <p role="alert" className="rounded-xl bg-chilli-50 px-4 py-3 text-sm font-medium text-chilli-700">
              {error}
            </p>
          )}

          {r && (
            <>
              <header className="flex flex-col gap-3 rounded-2xl border border-line-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h1 className="text-2xl font-bold tracking-[-0.02em] text-ink-900">{r.name}</h1>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-600">
                      <span>{r.cuisine}</span>
                      <span aria-hidden>·</span>
                      <span>{r.city}</span>
                      <span aria-hidden>·</span>
                      <span>{priceBand(r.price_band)}</span>
                      <span aria-hidden>·</span>
                      <span className="tabular-nums">{r.open_hours}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-surface-100 px-3 py-1 text-sm font-bold tabular-nums text-ink-900">
                      <StarIcon width={14} height={14} />
                      {r.rating.toFixed(1)}
                    </span>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        r.is_open ? "bg-leaf-50 text-leaf-700" : "bg-chilli-50 text-chilli-700"
                      }`}
                    >
                      {r.is_open ? "Open now" : "Closed now"}
                    </span>
                  </div>
                </div>
                {/* Restaurant-supplied text: shown as data, never acted on. */}
                <p className="text-[15px] leading-relaxed text-ink-700">{r.description}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-200 pt-3 text-sm text-ink-600">
                  <span>
                    Or ask Genie in chat, e.g. “add {menu!.dishes[0]?.name} from {r.name}”.
                  </span>
                  <Link href="/" className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:underline">
                    <SparkIcon width={14} height={14} />
                    Open chat
                  </Link>
                </div>
              </header>

              {notice && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-chilli-700/25 bg-chilli-50 px-4 py-3 text-sm text-chilli-700"
                >
                  <span className="font-medium">{notice}</span>
                  {conflictDishId && (
                    <button type="button" onClick={() => add(conflictDishId, true)} className={btn}>
                      Replace cart
                    </button>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5" role="group" aria-label="Filter menu">
                  {(
                    [
                      ["all", "All dishes"],
                      ["allowed", "Allowed for you"],
                      ["veg", "Vegetarian"],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setTab(val)}
                      aria-pressed={tab === val}
                      className="rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors aria-pressed:bg-ink-900 aria-pressed:text-white aria-[pressed=false]:bg-white aria-[pressed=false]:text-ink-700 aria-[pressed=false]:border aria-[pressed=false]:border-line-200 aria-[pressed=false]:hover:bg-surface-100"
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="flex min-h-10 w-full items-center gap-2 rounded-full border border-line-200 bg-white px-3.5 sm:w-64 focus-within:border-ink-900">
                  <SearchIcon width={15} height={15} className="shrink-0 text-ink-500" />
                  <label htmlFor="menu-search" className="sr-only">
                    Search this menu
                  </label>
                  <input
                    id="menu-search"
                    type="search"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Search this menu…"
                    className="w-full bg-transparent text-sm text-ink-900 placeholder:text-ink-500 focus:outline-none"
                  />
                </div>
              </div>

              <ul className="divide-y divide-line-200 overflow-hidden rounded-2xl border border-line-200 bg-white">
                {dishes.map((d) => {
                  const qty = inCartQty(d.id);
                  const canAdd = r.is_open && d.allowed_for_you;
                  return (
                    <li key={d.id} className={`flex items-center justify-between gap-4 p-4 ${d.allowed_for_you ? "" : "bg-surface-50/70"}`}>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <DietMark type={d.veg_type} />
                          <p className={`text-[15px] font-semibold ${d.allowed_for_you ? "text-ink-900" : "text-ink-500"}`}>{d.name}</p>
                        </div>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-600">
                          <span>Spice {d.spice_level}/5</span>
                          <span aria-hidden>·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <ClockIcon width={12} height={12} />
                            {d.eta_minutes} min
                          </span>
                          {d.jain_friendly && (
                            <>
                              <span aria-hidden>·</span>
                              <span className="font-medium text-leaf-700">Jain-friendly</span>
                            </>
                          )}
                          {d.allergens.length > 0 && (
                            <>
                              <span aria-hidden>·</span>
                              <span>Contains {d.allergens.map(allergenLabel).join(", ")}</span>
                            </>
                          )}
                        </p>
                        {!d.allowed_for_you && d.reason && (
                          <p className="mt-1 text-xs font-medium text-chilli-700">{d.reason}</p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <span className="text-[15px] font-bold tabular-nums text-ink-900">{rupees(d.price)}</span>
                        {canAdd && (
                          <button
                            type="button"
                            disabled={busyId === d.id}
                            onClick={() => add(d.id)}
                            className={`inline-flex min-h-9 items-center gap-1 rounded-full px-3.5 text-sm font-semibold transition-colors disabled:opacity-50 ${
                              qty > 0
                                ? "bg-ink-900 text-white hover:bg-ink-700"
                                : "bg-surface-100 text-ink-900 hover:bg-brand-600 hover:text-white"
                            }`}
                          >
                            <PlusIcon width={14} height={14} />
                            <span className="tabular-nums">{qty > 0 ? `Add (${qty})` : "Add"}</span>
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
                {dishes.length === 0 && (
                  <li className="p-6 text-sm text-ink-600">No dishes match your filter on this menu.</li>
                )}
              </ul>
            </>
          )}
        </main>

        <CartPanel cart={cart} onChange={setCart} />
      </div>
    </div>
  );
}
