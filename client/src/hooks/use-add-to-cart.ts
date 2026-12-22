"use client";
import { useState } from "react";
import { addToCart, ApiError } from "@/lib/api/client";
import { setCart } from "@/stores/cart";
import { toast } from "@/stores/toast";

type Pending = { dishId: string; qty: number; name: string; message: string };

/**
 * Adds dishes from one restaurant's menu. A cart holds one restaurant, so E_MIXED_RESTAURANT parks the add
 * in `pending` until the user picks "Replace cart" or "Keep cart". Other refusals toast the server's
 * message and rethrow, so the dish dialog can show it inline too.
 */
export function useAddToCart(restaurantName: string) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);

  async function add(dishId: string, qty: number, name: string, replace = false) {
    setBusyId(dishId);
    try {
      setCart(await addToCart(dishId, qty, replace));
      toast(replace ? `Started a new cart from ${restaurantName}` : `Added ${qty} × ${name}`);
      return true;
    } catch (e) {
      if (!replace && e instanceof ApiError && e.code === "E_MIXED_RESTAURANT") {
        setPending({ dishId, qty, name, message: e.message });
        return false;
      }
      toast(e instanceof Error ? e.message : "Couldn't add that dish.", "error");
      throw e;
    } finally {
      setBusyId(null);
    }
  }

  async function confirmReplace() {
    if (!pending) return;
    try {
      await add(pending.dishId, pending.qty, pending.name, true);
    } catch {
      // already toasted
    }
    setPending(null);
  }

  return { add: (dishId: string, qty: number, name: string) => add(dishId, qty, name), busyId, pending, confirmReplace, cancelReplace: () => setPending(null) };
}
