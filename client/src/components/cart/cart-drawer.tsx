"use client";
import { Dialog } from "@/components/ui/dialog";
import { XIcon } from "@/components/ui/icons";
import { iconBtn } from "@/components/ui/styles";
import { closeCartDrawer, useCart, useCartDrawer } from "@/stores/cart";
import { addedByMap, useGroup } from "@/stores/group";
import { CartBody } from "./cart-body";

/** Right-hand cart drawer opened from the header. No data-testid: the smoke test expects one cart on /genie. */
export function CartDrawer() {
  const open = useCartDrawer();
  const cart = useCart();
  const group = useGroup();
  return (
    <Dialog open={open} onClose={closeCartDrawer} label="Your cart" variant="drawer">
      <div className="flex items-center justify-between border-b-2 border-ink-900 bg-brand-500 px-5 py-4">
        <h2 className="text-heading text-ink-900">Your cart</h2>
        <button type="button" aria-label="Close cart" onClick={closeCartDrawer} className={`${iconBtn} bg-white/80`}>
          <XIcon />
        </button>
      </div>
      {/* Any link inside (restaurant, checkout, browse) leaves the drawer. */}
      <div className="flex-1 p-5" onClickCapture={(e) => (e.target as HTMLElement).closest("a") && closeCartDrawer()}>
        <CartBody cart={cart} editable showCheckout addedBy={addedByMap(group)} />
      </div>
    </Dialog>
  );
}
