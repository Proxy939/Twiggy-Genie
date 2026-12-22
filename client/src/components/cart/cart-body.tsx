"use client";
import Link from "next/link";
import { useState } from "react";
import { EmptyState, InlineAlert } from "@/components/ui/alert";
import { ClockIcon } from "@/components/ui/icons";
import { Photo } from "@/components/ui/photo";
import { Skeleton } from "@/components/ui/skeleton";
import { QuantityStepper } from "@/components/ui/stepper";
import { btn, btnText } from "@/components/ui/styles";
import { clearCart, removeCartItem, updateCartQty } from "@/lib/api/client";
import { dishPhoto } from "@/lib/images";
import { rupees } from "@/lib/utils/format";
import { setCart } from "@/stores/cart";
import type { Cart } from "@/types/api";

const DIET: Record<string, string> = { veg: "Veg", egg: "Egg", nonveg: "Non-veg" };

/** Server cart lines and total. Shared by the Genie column, the menu page column, the cart drawer and checkout (summary=false: its own summary shows totals). */
export function CartBody({
  cart,
  editable = false,
  showCheckout = false,
  summary = true,
  addedBy,
}: {
  cart: Cart | null;
  editable?: boolean;
  showCheckout?: boolean;
  summary?: boolean;
  /** dish_id → "you" or a friend's name, for a shared cart. */
  addedBy?: Record<string, string>;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [err, setErr] = useState("");

  async function run(id: string, call: () => Promise<Cart>, fallback: string) {
    if (busyId) return;
    setBusyId(id);
    setErr("");
    try {
      setCart(await call());
    } catch (e) {
      setErr(e instanceof Error ? e.message : fallback);
    } finally {
      setBusyId(null);
    }
  }

  if (!cart) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-14" />
        <Skeleton className="h-14" />
      </div>
    );
  }
  if (!cart.items.length) {
    return (
      <EmptyState
        title="Your cart is empty"
        body="Add dishes from a menu or ask Genie, and they show up here."
        action={
          <Link href="/restaurants" className={`${btnText} -ml-2.5 text-brand-600`}>
            Browse restaurants
          </Link>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {cart.restaurant && (
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link href={`/restaurants/${cart.restaurant.id}`} className="block truncate text-body font-semibold text-ink-900 hover:underline">
              {cart.restaurant.name}
            </Link>
            {cart.eta_minutes != null && (
              <p className="mt-0.5 flex items-center gap-1 text-meta text-ink-600 tabular-nums">
                <ClockIcon width={13} height={13} />
                Arrives in about {cart.eta_minutes} min
              </p>
            )}
            {!cart.restaurant.is_open && <p className="mt-1 text-meta font-medium text-chilli-700">Closed now</p>}
          </div>
          {editable && (
            <button
              type="button"
              disabled={busyId !== null}
              onClick={() => run("__clear__", clearCart, "Couldn't clear the cart. Try again.")}
              className={`${btnText} shrink-0 text-ink-600`}
            >
              Clear
            </button>
          )}
        </div>
      )}

      <ul className="flex flex-col divide-y divide-line-200 border-y border-line-200">
        {cart.items.map((i) => (
          <li key={i.dish_id} className="flex gap-3 py-3">
            <Photo src={dishPhoto(i.name)} alt="" sizes="56px" className="size-14 shrink-0 rounded-thumb" />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 text-meta font-semibold text-ink-900">
                  <span className="tabular-nums">{i.quantity} ×</span> {i.name}
                </p>
                <span className="shrink-0 text-meta font-semibold tabular-nums text-ink-900">{rupees(i.line_total_inr)}</span>
              </div>
              <p className="text-meta text-ink-500">
                {DIET[i.veg_type] ?? i.veg_type} · {i.spice_level > 0 ? `Spice ${i.spice_level}/5` : "Not spicy"}
              </p>
              {addedBy?.[i.dish_id] && <p className="text-meta text-ink-600">Added by {addedBy[i.dish_id]}</p>}
              {editable && (
                <QuantityStepper
                  value={i.quantity}
                  label={i.name}
                  trashAtMin
                  busy={busyId !== null}
                  onChange={(n) =>
                    run(i.dish_id, () => (n <= 0 ? removeCartItem(i.dish_id) : updateCartQty(i.dish_id, n)), "Couldn't update the cart. Try again.")
                  }
                />
              )}
            </div>
          </li>
        ))}
      </ul>

      {summary && (
        <>
          <dl className="grid grid-cols-[1fr_auto] gap-y-1.5 text-meta">
            <dt className="text-ink-600">Delivery fee</dt>
            <dd className="text-right tabular-nums text-ink-600">{rupees(0)}</dd>
            <dt className="text-body font-semibold text-ink-900">Total</dt>
            <dd className="text-right text-body font-bold tabular-nums text-ink-900">{rupees(cart.total_inr)}</dd>
          </dl>
          {cart.warnings.map((w) => (
            <InlineAlert key={w.code} tone="warn">
              {w.message}
            </InlineAlert>
          ))}
        </>
      )}
      {err && <InlineAlert tone="error">{err}</InlineAlert>}

      {showCheckout && (
        <Link href="/checkout" className={`${btn} w-full`}>
          Go to checkout
        </Link>
      )}
    </div>
  );
}
