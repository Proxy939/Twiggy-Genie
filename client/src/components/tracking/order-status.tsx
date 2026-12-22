"use client";
import Link from "next/link";
import { OrderProgressBar } from "@/components/tracking/timeline";
import { GenerateReveal } from "@/components/ui/generate-reveal";
import { useLiveOrder } from "@/hooks/use-live-order";
import { isFinal, rupees, statusLabel } from "@/lib/utils/format";
import type { Order } from "@/types/api";

/** Live order status card inside the chat (G3), styled after DoorDash's live order progress sheet. */
export function OrderStatus({ order: initial }: { order: Order }) {
  const order = useLiveOrder(initial, initial.id)!;
  return (
    <GenerateReveal onceKey="genie:order-status" duration={1250}>
      <section aria-label="Order status" className="flex flex-col gap-3 rounded-card border-2 border-ink-900 bg-white p-4 shadow-card">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-body font-bold text-ink-900">{order.restaurant.name}</p>
        <span className="text-meta font-semibold tabular-nums text-ink-900">{rupees(order.total_inr)}</span>
      </div>
      <p aria-live="polite" data-testid="order-status" className="text-meta font-semibold text-ink-900">
        {statusLabel(order.status)}
        {!isFinal(order.status) && <span className="font-normal text-ink-600">, about {order.eta_remaining_minutes} min to go</span>}
      </p>
      <OrderProgressBar status={order.status} />
      <div className="pt-1">
        <Link
          href={`/orders/${order.id}`}
          className="inline-flex min-h-9 items-center rounded-full border-2 border-ink-900 bg-sky-500 px-4 text-meta font-bold text-white shadow-btn transition-all hover:-translate-y-0.5 hover:bg-sky-600"
        >
          Track order
        </Link>
      </div>
      </section>
    </GenerateReveal>
  );
}
