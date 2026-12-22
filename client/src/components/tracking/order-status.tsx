"use client";
import Link from "next/link";
import { OrderTracking } from "@/components/tracking/order-tracking";
import { GenerateReveal } from "@/components/ui/generate-reveal";
import { useLiveOrder } from "@/hooks/use-live-order";
import type { Order } from "@/types/api";

/** Live order card inside the chat: the same tracking view as /orders/<id>, stacked. */
export function OrderStatus({ order: initial, showMap = false }: { order: Order; showMap?: boolean }) {
  const order = useLiveOrder(initial, initial.id)!;
  return (
    <GenerateReveal onceKey="genie:order-status" duration={1250}>
      <section aria-label="Order status" className="flex flex-col gap-3 rounded-card border-2 border-ink-900 bg-white p-4 shadow-card">
        <OrderTracking order={order} showMap={showMap}>
          <div>
            <Link
              href={`/orders/${order.id}`}
              className="inline-flex min-h-9 items-center rounded-full border-2 border-ink-900 bg-sky-500 px-4 text-meta font-bold text-white shadow-btn transition-all hover:-translate-y-0.5 hover:bg-sky-600"
            >
              Track order
            </Link>
          </div>
        </OrderTracking>
      </section>
    </GenerateReveal>
  );
}
