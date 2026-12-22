import { useSyncExternalStore } from "react";
import { getCart } from "@/lib/api/client";
import type { Cart } from "@/types/api";

// One server cart for the whole app: the header badge, the drawer, the Genie column and the menu page read it here.
let cart: Cart | null = null;
let version = 0;
let drawerOpen = false;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function setCart(next: Cart | null) {
  cart = next;
  version++;
  emit();
}

export const useCart = () => useSyncExternalStore(subscribe, () => cart, () => null);

/** Fetches the cart once at a time. A newer setCart (from a stream or a click) wins over a slow GET. */
export function loadCart() {
  if (!inflight) {
    const v = version;
    inflight = getCart()
      .then((c) => {
        if (version === v) setCart(c);
      })
      .catch(() => {})
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

export const itemCount = (c: Cart | null) => c?.items.reduce((s, i) => s + i.quantity, 0) ?? 0;

export function openCartDrawer() {
  drawerOpen = true;
  emit();
}
export function closeCartDrawer() {
  drawerOpen = false;
  emit();
}
export const useCartDrawer = () => useSyncExternalStore(subscribe, () => drawerOpen, () => false);
