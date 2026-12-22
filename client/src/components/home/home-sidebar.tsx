"use client";
import Link from "next/link";
import { useState } from "react";
import { CheckIcon, MapPinIcon, MinusIcon, PlusIcon, SparkIcon, TrashIcon } from "@/components/ui/icons";
import { Photo } from "@/components/ui/photo";
import { removeCartItem, updateCartQty } from "@/lib/api/client";
import { dishPhoto } from "@/lib/images";
import { allergenLabel, dietLabel, rupees } from "@/lib/utils/format";
import { itemCount, setCart, useCart } from "@/stores/cart";
import { openGenie } from "@/stores/genie";
import type { Me } from "@/types/api";

/**
 * Sticky right-hand dashboard panel modeled on the reference:
 * 1. Vibrant orange-coral Twiggy Genie Profile Card (City, Diet/Allergies, Budget, Ask Genie)
 * 2. Your Address block with Change button & quick links
 * 3. Live Order Menu (real cart with dish thumbnails, +/- qty steppers, delivery fee, total, Checkout)
 */
export function HomeSidebar({ me }: { me: Me }) {
  const p = me.profile;
  const cart = useCart();
  const count = itemCount(cart);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function changeQty(dishId: string, nextQty: number) {
    setBusyId(dishId);
    try {
      const updated = nextQty <= 0 ? await removeCartItem(dishId) : await updateCartQty(dishId, nextQty);
      setCart(updated);
    } catch {
      // ignore; server cart stays source of truth
    } finally {
      setBusyId(null);
    }
  }

  const address = p.address_text ? `${p.address_text}, ${p.city}` : p.city;

  return (
    <aside aria-label="Your profile and order menu" className="flex flex-col gap-5 xl:sticky xl:top-[calc(var(--spacing-header)+1rem)] xl:self-start">
      <div className="flex flex-col gap-5 rounded-3xl border border-line-200 bg-white p-5 shadow-xs">
        {/* 1. Vibrant Gradient Profile / Genie Pass Card (replaces static balance card with real Twiggy Genie info) */}
        <div>
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="font-sans text-body font-bold text-ink-900">Your Genie Pass</h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-leaf-50 px-2 py-0.5 text-[11px] font-bold text-leaf-700">
              <CheckIcon width={11} height={11} />
              Active
            </span>
          </div>

          <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-[#ff9a2e] via-[#f28a19] to-[#d94814] p-4 text-white shadow-md">
            <div aria-hidden className="pointer-events-none absolute -top-8 -right-8 size-28 rounded-full bg-white/15" />
            <div aria-hidden className="pointer-events-none absolute -bottom-10 -left-6 size-24 rounded-full bg-white/10" />

            <div className="relative flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-white/80">Saved Diet &amp; Safety</p>
                <p className="mt-0.5 font-display text-heading leading-tight text-white">{dietLabel(p.diet)}</p>
              </div>
              <button
                type="button"
                onClick={() => openGenie()}
                className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-bold text-ink-900 shadow-xs transition-transform hover:scale-105"
              >
                <SparkIcon width={12} height={12} className="text-brand-600" />
                Ask Genie
              </button>
            </div>

            <div className="relative mt-4 flex items-end justify-between gap-2 text-xs">
              <div className="min-w-0">
                <p className="text-white/75">Allergies</p>
                <p className="truncate font-bold text-white">
                  {p.allergens.length > 0 ? `No ${p.allergens.map(allergenLabel).join(", ")}` : "None set"}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-white/75">{p.default_budget_inr ? "Usual Budget" : "Delivery Fee"}</p>
                <p className="text-subhead font-extrabold tabular-nums text-white">
                  {p.default_budget_inr ? rupees(p.default_budget_inr) : "₹0"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 2. Your Address */}
        <div className="border-t border-line-200 pt-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-sans text-body font-bold text-ink-900">Your Address</h2>
            <Link
              href="/profile"
              className="rounded-lg border border-brand-500/60 px-2.5 py-0.5 text-xs font-bold text-brand-600 transition-colors hover:bg-brand-50"
            >
              Change
            </Link>
          </div>
          <p className="mt-2 flex items-start gap-1.5 text-meta font-semibold text-ink-900">
            <MapPinIcon width={15} height={15} className="mt-0.5 shrink-0 text-brand-500" />
            <span className="line-clamp-2">{address}</span>
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <Link
              href="/profile"
              className="rounded-lg border border-line-200 bg-surface-50 px-2.5 py-1 text-xs font-semibold text-ink-700 hover:border-ink-900/30 hover:text-ink-900"
            >
              Edit Diet
            </Link>
            <Link
              href="/profile#orders"
              className="rounded-lg border border-line-200 bg-surface-50 px-2.5 py-1 text-xs font-semibold text-ink-700 hover:border-ink-900/30 hover:text-ink-900"
            >
              Past Orders
            </Link>
          </div>
        </div>

        {/* 3. Live Order Menu (Cart) */}
        <div className="border-t border-line-200 pt-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-sans text-body font-bold text-ink-900">Order Menu</h2>
            <span className="text-xs font-semibold tabular-nums text-ink-500">
              {count > 0 ? `${count} item${count === 1 ? "" : "s"}` : "Empty"}
            </span>
          </div>

          {!cart || cart.items.length === 0 ? (
            <div className="flex flex-col items-center gap-2.5 rounded-2xl border border-dashed border-line-300 bg-cream/60 p-4 text-center">
              <p className="text-meta font-semibold text-ink-700">Your order bag is empty</p>
              <p className="text-xs text-ink-500">Pick dishes from any kitchen or let Genie build a cart for you.</p>
              <button
                type="button"
                onClick={() => openGenie("Suggest a popular meal under ₹300 that arrives in 30 minutes")}
                className="mt-1 inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-brand-600"
              >
                <SparkIcon width={14} height={14} />
                Ask Genie to fill cart
              </button>
            </div>
          ) : (
            <>
              {cart.restaurant && (
                <p className="mb-2 truncate text-xs font-semibold text-ink-500">
                  From{" "}
                  <Link href={`/restaurants/${cart.restaurant.id}`} className="text-ink-900 hover:text-brand-600 hover:underline">
                    {cart.restaurant.name}
                  </Link>
                </p>
              )}

              <ul className="flex max-h-64 flex-col gap-3 overflow-y-auto pr-0.5">
                {cart.items.map((item) => {
                  const isBusy = busyId === item.dish_id;
                  return (
                    <li key={item.dish_id} className="flex items-center gap-2.5">
                      <Photo
                        src={dishPhoto(item.name)}
                        alt=""
                        sizes="3rem"
                        className="size-12 shrink-0 rounded-xl border border-line-200"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-meta font-bold text-ink-900">{item.name}</p>
                        <p className="text-xs font-bold tabular-nums text-brand-600">{rupees(item.line_total_inr)}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          aria-label={item.quantity <= 1 ? `Remove ${item.name}` : `Decrease ${item.name}`}
                          onClick={() => changeQty(item.dish_id, item.quantity - 1)}
                          className="inline-flex size-6 items-center justify-center rounded-full bg-surface-100 text-ink-700 transition-colors hover:bg-line-200 disabled:opacity-50"
                        >
                          {item.quantity <= 1 ? <TrashIcon width={11} height={11} /> : <MinusIcon width={11} height={11} />}
                        </button>
                        <span className="min-w-4 text-center text-xs font-bold tabular-nums text-ink-900">{item.quantity}</span>
                        <button
                          type="button"
                          disabled={isBusy}
                          aria-label={`Increase ${item.name}`}
                          onClick={() => changeQty(item.dish_id, item.quantity + 1)}
                          className="inline-flex size-6 items-center justify-center rounded-full bg-brand-500 text-white transition-colors hover:bg-brand-600 disabled:opacity-50"
                        >
                          <PlusIcon width={11} height={11} />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <dl className="mt-4 grid grid-cols-[1fr_auto] gap-y-1.5 border-t border-line-200 pt-3 text-xs">
                <dt className="text-ink-500">Delivery</dt>
                <dd className="text-right font-semibold tabular-nums text-leaf-700">₹0</dd>
                <dt className="text-body font-bold text-ink-900">Total</dt>
                <dd className="text-right text-body font-extrabold tabular-nums text-brand-600">{rupees(cart.total_inr)}</dd>
              </dl>

              <Link
                href="/checkout"
                className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-500 px-4 text-meta font-bold text-white shadow-xs transition-all hover:-translate-y-0.5 hover:bg-brand-600"
              >
                Checkout · {rupees(cart.total_inr)}
              </Link>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
