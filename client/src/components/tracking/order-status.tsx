"use client";
import Link from "next/link";
import { OrderProgressBar } from "@/components/tracking/timeline";
import { useLiveOrder } from "@/hooks/use-live-order";
import { isFinal, rupees, statusLabel } from "@/lib/utils/format";
import type { Order } from "@/types/api";

/** Live order status card inside the chat (G3), styled after DoorDash's live order progress sheet. */
export function OrderStatus({ order: initial }: { order: Order }) {
  const order = useLiveOrder(initial, initial.id)!;
  return (
    <section aria-label="Order status" className="flex flex-col gap-3 rounded-2xl border border-line-200 bg-white p-4 shadow-[0_2px_10px_rgb(0_0_0/.04)]">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[15px] font-bold text-ink-900">{order.restaurant.name}</p>
        <span className="text-sm font-semibold tabular-nums text-ink-900">{rupees(order.total_inr)}</span>
      </div>
      <p aria-live="polite" data-testid="order-status" className="text-sm font-semibold text-ink-900">
        {statusLabel(order.status)}
        {!isFinal(order.status) && <span className="font-normal text-ink-600">, about {order.eta_remaining_minutes} min to go</span>}
      </p>
      <OrderProgressBar status={order.status} />
      <div className="pt-1">
        <Link
          href={`/orders/${order.id}`}
          className="inline-flex min-h-9 items-center rounded-full bg-surface-100 px-4 text-sm font-semibold text-ink-900 transition-colors hover:bg-line-200"
        >
          Track order
        </Link>
      </div>
    </section>
  );
}
