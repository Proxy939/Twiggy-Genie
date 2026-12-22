"use client";
import { Dialog } from "@/components/ui/dialog";
import { btn, btnText } from "@/components/ui/styles";
import { useCart } from "@/stores/cart";

/** Asked when a dish comes from a different restaurant than the cart's (server code E_MIXED_RESTAURANT). */
export function MixedRestaurantDialog({
  open,
  restaurantName,
  message,
  busy,
  onReplace,
  onKeep,
}: {
  open: boolean;
  restaurantName: string;
  message: string;
  busy: boolean;
  onReplace: () => void;
  onKeep: () => void;
}) {
  const current = useCart()?.restaurant?.name;
  // While replacing, Keep and Escape would close the dialog but the server replaces the cart anyway.
  return (
    <Dialog open={open} onClose={() => !busy && onKeep()} label="Replace your cart?" className="max-w-confirm">
      <div className="flex flex-col gap-3 p-6">
        <h2 className="text-heading font-bold text-ink-900">Replace your cart?</h2>
        <p className="text-body text-ink-700">
          {current
            ? `Your cart has items from ${current}. Adding this dish starts a new cart from ${restaurantName}.`
            : message}
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          <button type="button" onClick={onKeep} disabled={busy} className={btnText}>
            Keep cart
          </button>
          <button type="button" onClick={onReplace} disabled={busy} aria-busy={busy} className={btn}>
            Replace cart
          </button>
        </div>
      </div>
    </Dialog>
  );
}
