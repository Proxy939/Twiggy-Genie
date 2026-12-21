"use client";
import { rupees } from "@/lib/utils/format";
import type { Cart } from "@/types/api";

function CartBody({ cart }: { cart: Cart | null }) {
  if (!cart) return <p className="text-neutral-600">Loading the cart…</p>;
  if (!cart.items.length) return <p className="text-neutral-600">Empty. Ask Genie for a dish and it appears here.</p>;
  return (
    <>
      {cart.restaurant && (
        <p className="font-medium">
          {cart.restaurant.name}
          {!cart.restaurant.is_open && <span className="text-chilli-700"> (closed now)</span>}
        </p>
      )}
      <ul className="divide-y divide-neutral-200">
        {cart.items.map((i) => (
          <li key={i.dish_id} className="flex justify-between gap-3 py-2">
            <span>
              {i.quantity} × {i.name}
            </span>
            <span className="tabular-nums">{rupees(i.line_total_inr)}</span>
          </li>
        ))}
      </ul>
      <dl className="grid grid-cols-[1fr_auto] gap-y-1 border-t border-neutral-300 pt-2">
        <dt className="font-semibold">Total</dt>
        <dd className="text-right font-semibold tabular-nums">{rupees(cart.total_inr)}</dd>
        {cart.eta_minutes != null && (
          <>
            <dt className="text-neutral-600">Arrives in about</dt>
            <dd className="text-right tabular-nums text-neutral-600">{cart.eta_minutes} min</dd>
          </>
        )}
      </dl>
      {cart.warnings.map((w) => (
        <p key={w.code} className="rounded-md bg-chilli-50 px-2.5 py-1.5 text-sm text-chilli-700">
          {w.message}
        </p>
      ))}
    </>
  );
}

const summary = (cart: Cart | null) => {
  const n = cart?.items.reduce((s, i) => s + i.quantity, 0) ?? 0;
  return n ? `${n} item${n > 1 ? "s" : ""} · ${rupees(cart!.total_inr)}` : "Empty";
};

/** Server-truth cart: shown beside the chat on wide screens and as a bottom sheet on phones. */
export function CartPanel({ cart }: { cart: Cart | null }) {
  return (
    <>
      <aside
        aria-label="Cart"
        aria-live="polite"
        data-testid="cart"
        className="hidden w-80 shrink-0 flex-col gap-3 overflow-y-auto border-l border-neutral-200 p-4 lg:flex"
      >
        <h2 className="text-lg font-semibold">Cart</h2>
        <CartBody cart={cart} />
      </aside>
      <details className="group fixed inset-x-0 bottom-0 z-10 border-t border-neutral-300 bg-white shadow-[0_-4px_16px_rgb(0_0_0/.08)] lg:hidden">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 font-semibold">
          <span>Cart</span>
          <span className="tabular-nums">
            {summary(cart)} <span aria-hidden className="inline-block group-open:rotate-180">▴</span>
          </span>
        </summary>
        <div className="flex max-h-[60dvh] flex-col gap-3 overflow-y-auto px-4 pb-4">
          <CartBody cart={cart} />
        </div>
      </details>
    </>
  );
}
