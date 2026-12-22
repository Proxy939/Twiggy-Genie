"use client";
import { useState } from "react";
import { btnQuiet, btnText, field } from "@/components/ui/styles";
import { shareCart, stopSharing } from "@/lib/api/client";
import { useCart } from "@/stores/cart";
import { loadGroup, useGroup } from "@/stores/group";
import { toast } from "@/stores/toast";
// The raw token can't be read back from the server, so the link is kept on this device while it works.
const KEY = (cartId: string) => `twiggy.share.${cartId}`;
/** Owner control: make a join link for friends, see who joined, turn the link off. */
export function ShareCart() {
  const cart = useCart();
  const group = useGroup();
  const [busy, setBusy] = useState(false);
  if (!cart?.items.length) return null;
  const active = !!group?.cart_id && group.link_active;
  const link = active ? localStorage.getItem(KEY(group.cart_id!)) : null;
  const friends = (group?.members ?? []).filter((m) => !m.is_owner).map((m) => m.name);
  const joined =
    friends.length === 0
      ? "No one has joined yet."
      : friends.length <= 2
        ? `${friends.join(" and ")} joined.`
        : `${friends.length} friends joined.`;
  async function run(call: () => Promise<void>) {
    setBusy(true);
    try {
      await call();
      await loadGroup();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Something went wrong. Try again.", "error");
    } finally {
      setBusy(false);
    }
  }
  const share = () =>
    run(async () => {
      let url = link;
      if (!url) {
        const s = await shareCart();
        url = `${location.origin}/join/${s.token}`;
        localStorage.setItem(KEY(s.cart_id), url);
      }
      try {
        await navigator.clipboard.writeText(url);
        toast("Link copied");
      } catch {
        toast("Couldn't copy. Copy the link from the box instead.");
      }
    });
  const stop = () =>
    run(async () => {
      await stopSharing();
      if (group?.cart_id) localStorage.removeItem(KEY(group.cart_id));
      toast("Link turned off. Friends who already joined can still add dishes.");
    });
  return (
    <div className="flex flex-col gap-2 rounded-thumb border-2 border-ink-900/15 bg-surface-50 p-3">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-meta text-ink-600">
          {active ? joined : "Friends add their own dishes. You place the order."}
        </p>
        <button type="button" onClick={share} disabled={busy} aria-busy={busy} className={`${btnQuiet} min-h-9 shrink-0 px-3.5 text-meta`}>
          {link ? "Copy link" : "Share cart"}
        </button>
      </div>
      {active && (
        <div className="flex items-center justify-end gap-2">
          {link && (
            <input
              readOnly
              aria-label="Share link"
              value={link}
              onFocus={(e) => e.currentTarget.select()}
              className={`${field} min-h-9 py-1.5 text-meta`}
            />
          )}
          <button type="button" onClick={stop} disabled={busy} className={`${btnText} shrink-0 text-ink-600`}>
            Stop sharing
          </button>
        </div>
      )}
    </div>
  );
}
