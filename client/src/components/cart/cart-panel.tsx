"use client";
import { rupees } from "@/lib/utils/format";
import { itemCount, useCart } from "@/stores/cart";
import { addedByMap, useGroup } from "@/stores/group";
import { CartBody } from "./cart-body";
import { GroupChat } from "./group-chat";
import { ShareCart } from "./share-cart";

/** Sticky cart column (Genie page, menu page). The caller sets visibility and width through className. */
export function CartPanel({ className = "", showCheckout = false }: { className?: string; showCheckout?: boolean }) {
  const cart = useCart();
  const group = useGroup();
  const count = itemCount(cart);
  const summary = count ? `${count} item${count > 1 ? "s" : ""} · ${rupees(cart!.total_inr)}` : "Empty";
  return (
    <aside aria-label="Cart" aria-live="polite" data-testid="cart" className={`flex-col gap-4 overflow-y-auto ${className}`}>
      <div className="flex items-center justify-between">
        <h2 className="text-subhead font-bold text-ink-900">Cart</h2>
        <span className="text-meta font-medium tabular-nums text-ink-600">{summary}</span>
      </div>
      <ShareCart />
      <CartBody cart={cart} editable showCheckout={showCheckout} addedBy={addedByMap(group)} />
      {group?.cart_id && group.members.length > 1 && (
        <div className="border-t border-line-200 pt-4">
          <GroupChat cartId={group.cart_id} />
        </div>
      )}
    </aside>
  );
}
