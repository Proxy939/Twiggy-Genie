"use client";
import { BagIcon } from "@/components/ui/icons";
import { iconBtn } from "@/components/ui/styles";
import { itemCount, openCartDrawer, useCart } from "@/stores/cart";

export function CartButton() {
  const count = itemCount(useCart());
  return (
    <button type="button" aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`} onClick={openCartDrawer} className={`${iconBtn} relative`}>
      <BagIcon width={20} height={20} />
      {count > 0 && (
        <span aria-hidden className="absolute -top-0.5 -right-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-ink-900 bg-brand-500 px-1 text-meta leading-none font-bold tabular-nums text-ink-900">
          {count}
        </span>
      )}
    </button>
  );
}
