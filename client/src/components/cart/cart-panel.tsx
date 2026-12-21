"use client";
import { useState } from "react";
import { BagIcon, ChevronDownIcon, ClockIcon, MinusIcon, PlusIcon, StoreIcon } from "@/components/ui/icons";
import { clearCart, removeCartItem, updateCartQty } from "@/lib/api/client";
import { rupees } from "@/lib/utils/format";
import type { Cart } from "@/types/api";

function CartBody({ cart, onChange }: { cart: Cart | null; onChange?: (c: Cart) => void }) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [err, setErr] = useState("");

  async function changeQty(dishId: string, nextQty: number) {
    if (!onChange || busyId) return;
    setBusyId(dishId);
    setErr("");
    try {
      const updated = nextQty <= 0 ? await removeCartItem(dishId) : await updateCartQty(dishId, nextQty);
      onChange(updated);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't update the cart. Try again.");
    } finally {
      setBusyId(null);
    }
  }

  async function empty() {
    if (!onChange || busyId) return;
    setBusyId("__clear__");
    setErr("");
    try {
      onChange(await clearCart());
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't clear the cart.");
    } finally {
      setBusyId(null);
    }
  }

  if (!cart) return <p className="text-sm text-ink-600">Loading cart…</p>;
  if (!cart.items.length) {
    return (
      <div className="flex flex-col items-start gap-2 rounded-2xl border border-dashed border-line-300 bg-white p-5 text-sm text-ink-600">
        <BagIcon width={22} height={22} className="text-ink-500" />
        <p className="font-medium text-ink-900">Your cart is empty</p>
        <p>Ask Genie for a dish or add items from a restaurant menu and they appear here.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line-200 bg-white p-4">
      {cart.restaurant && (
        <div className="flex items-start justify-between gap-2 border-b border-line-200 pb-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 font-semibold text-ink-900">
              <StoreIcon width={16} height={16} className="shrink-0 text-ink-600" />
              <span className="truncate">{cart.restaurant.name}</span>
            </p>
            {cart.eta_minutes != null && (
              <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-600 tabular-nums">
                <ClockIcon width={13} height={13} />
                Arrives in about {cart.eta_minutes} min
              </p>
            )}
            {!cart.restaurant.is_open && <p className="mt-1 text-xs font-medium text-chilli-700">Closed now</p>}
          </div>
          {onChange && (
            <button
              type="button"
              disabled={busyId !== null}
              onClick={empty}
              className="shrink-0 rounded-full px-2.5 py-1 text-xs font-medium text-ink-600 hover:bg-surface-100 hover:text-ink-900 disabled:opacity-50"
            >
              Clear
            </button>
          )}
        </div>
      )}

      <ul className="divide-y divide-line-200">
        {cart.items.map((i) => (
          <li key={i.dish_id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
            <div className="min-w-0 flex-1">
              <p className="font-medium text-ink-900">
                <span className="tabular-nums">{i.quantity} ×</span> {i.name}
              </p>
              <p className="text-xs text-ink-500 tabular-nums">{rupees(i.unit_price_inr)} each</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {onChange && (
                <div className="inline-flex items-center rounded-full bg-surface-100 p-0.5">
                  <button
                    type="button"
                    aria-label={`Remove one ${i.name}`}
                    disabled={busyId !== null}
                    onClick={() => changeQty(i.dish_id, i.quantity - 1)}
                    className="inline-flex size-7 items-center justify-center rounded-full text-ink-900 hover:bg-white disabled:opacity-40"
                  >
                    <MinusIcon width={13} height={13} />
                  </button>
                  <span className="min-w-5 text-center text-xs font-semibold tabular-nums">{i.quantity}</span>
                  <button
                    type="button"
                    aria-label={`Add one ${i.name}`}
                    disabled={busyId !== null}
                    onClick={() => changeQty(i.dish_id, i.quantity + 1)}
                    className="inline-flex size-7 items-center justify-center rounded-full text-ink-900 hover:bg-white disabled:opacity-40"
                  >
                    <PlusIcon width={13} height={13} />
                  </button>
                </div>
              )}
              <span className="min-w-14 text-right font-semibold tabular-nums text-ink-900">{rupees(i.line_total_inr)}</span>
            </div>
          </li>
        ))}
      </ul>

      <dl className="grid grid-cols-[1fr_auto] gap-y-1.5 border-t border-line-200 pt-3 text-sm">
        <dt className="font-semibold text-ink-900">Total</dt>
        <dd className="text-right font-bold tabular-nums text-ink-900">{rupees(cart.total_inr)}</dd>
        {cart.eta_minutes != null && (
          <>
            <dt className="text-ink-600">Estimated arrival</dt>
            <dd className="text-right tabular-nums text-ink-600">{cart.eta_minutes} min</dd>
          </>
        )}
      </dl>

      {cart.warnings.map((w) => (
        <p key={w.code} className="rounded-xl bg-chilli-50 px-3 py-2 text-xs font-medium text-chilli-700">
          {w.message}
        </p>
      ))}
      {err && (
        <p role="alert" className="rounded-xl bg-chilli-50 px-3 py-2 text-xs font-medium text-chilli-700">
          {err}
        </p>
      )}
    </div>
  );
}

const itemCount = (cart: Cart | null) => cart?.items.reduce((s, i) => s + i.quantity, 0) ?? 0;

/** Server-truth cart: sticky right column on desktop, DoorDash-style bottom pill sheet on phones. */
export function CartPanel({ cart, onChange }: { cart: Cart | null; onChange?: (c: Cart) => void }) {
  const count = itemCount(cart);
  const summaryText = count ? `${count} item${count > 1 ? "s" : ""} · ${rupees(cart!.total_inr)}` : "Empty";
  return (
    <>
      <aside
        aria-label="Cart"
        aria-live="polite"
        data-testid="cart"
        className="hidden w-88 shrink-0 flex-col gap-3 overflow-y-auto border-l border-line-200 bg-surface-50/70 p-4 lg:flex xl:w-96"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-bold tracking-[-0.015em] text-ink-900">Cart</h2>
          <span className="text-xs font-medium tabular-nums text-ink-600">{summaryText}</span>
        </div>
        <CartBody cart={cart} onChange={onChange} />
      </aside>

      <details className="group fixed inset-x-0 bottom-0 z-20 border-t border-line-200 bg-white shadow-[0_-6px_20px_rgb(0_0_0/.08)] lg:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-2.5">
          <div
            className={`flex min-h-11 w-full items-center justify-between rounded-full px-4 text-sm font-semibold transition-colors ${
              count > 0 ? "bg-brand-600 text-white" : "bg-surface-100 text-ink-900"
            }`}
          >
            <span className="flex items-center gap-2">
              <BagIcon width={16} height={16} />
              <span>{count > 0 ? "View cart" : "Cart"}</span>
            </span>
            <span className="flex items-center gap-1.5 tabular-nums">
              {summaryText}
              <ChevronDownIcon width={16} height={16} className="rotate-180 transition-transform group-open:rotate-0" />
            </span>
          </div>
        </summary>
        <div className="max-h-[60dvh] overflow-y-auto px-4 pb-4">
          <CartBody cart={cart} onChange={onChange} />
        </div>
      </details>
    </>
  );
}
