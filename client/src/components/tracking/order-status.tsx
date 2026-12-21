"use client";
import Link from "next/link";
import { useLiveOrder } from "@/hooks/use-live-order";
import { isFinal, rupees, statusLabel } from "@/lib/utils/format";
import type { Order } from "@/types/api";

/** Live order status inside the chat (G3). */
export function OrderStatus({ order: initial }: { order: Order }) {
  const order = useLiveOrder(initial, initial.id)!;
  return (
    <section aria-label="Order status" className="rounded-xl border border-leaf-700/30 bg-leaf-50 p-4">
      <p className="font-semibold">
        {order.restaurant.name} · {rupees(order.total_inr)}
      </p>
      <p aria-live="polite" data-testid="order-status">
        {statusLabel(order.status)}
        {!isFinal(order.status) && `, about ${order.eta_remaining_minutes} min to go`}
      </p>
      <Link href={`/orders/${order.id}`} className="mt-1 inline-block font-medium text-leaf-700 underline underline-offset-4">
        Track order
      </Link>
    </section>
  );
}
