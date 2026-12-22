import { useSyncExternalStore } from "react";
import { getMyGroup } from "@/lib/api/client";
import { loadCart } from "@/stores/cart";
import type { GroupCart } from "@/types/api";
// The owner's view of their own cart as a group cart: who added what, who joined, whether the link is on.
let group: GroupCart | null = null;
let lastItems: string | null = null;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
export function setGroup(next: GroupCart | null) {
  group = next;
  listeners.forEach((l) => l());
}
export const currentGroup = () => group;
export const useGroup = () => useSyncExternalStore(subscribe, () => group, () => null);
const itemsKey = (g: GroupCart) => JSON.stringify([g.items.map((i) => [i.dish_id, i.quantity]), g.total_inr]);
const metaKey = (g: GroupCart | null) => JSON.stringify(g && [g.cart_id, g.link_active, g.members, g.items.map((i) => i.added_by_user_id)]);
/** Fetches the group view; refreshes the cart store only when a friend changed the lines (so checkout re-previews only then). */
export function loadGroup() {
  inflight ??= getMyGroup()
    .then((g) => {
      const k = itemsKey(g);
      if (k !== lastItems) {
        // loadCart, not setCart(g): it skips the result if a click changed the cart while this GET was out.
        if (lastItems !== null) loadCart();
        lastItems = k;
        setGroup(g);
      } else if (metaKey(g) !== metaKey(group)) setGroup(g);
    })
    .catch(() => {})
    .finally(() => {
      inflight = null;
    });
  return inflight;
}
/** dish_id → "you" or the adder's name, only once someone has joined. */
export function addedByMap(g: GroupCart | null): Record<string, string> | undefined {
  if (!g || g.members.length < 2) return undefined;
  return Object.fromEntries(g.items.map((i) => [i.dish_id, i.mine ? "you" : i.added_by_name]));
}
