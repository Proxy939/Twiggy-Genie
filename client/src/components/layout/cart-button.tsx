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
        <span aria-hidden className="absolute -top-0.5 -right-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1 text-meta leading-none font-bold tabular-nums text-white">
          {count}
        </span>
      )}
    </button>
  );
}
