"use client";
import Link from "next/link";
import { btnDark } from "@/components/ui/styles";
import { OrderProgressBar } from "@/components/tracking/timeline";
import { useLiveOrder } from "@/hooks/use-live-order";
import { etaText, isFinal, statusLabel } from "@/lib/utils/format";
import type { Order } from "@/types/api";

/** Home strip for an order that is still on its way; it hides itself once the stream says delivered or cancelled. */
export function ActiveOrderBar({ order: initial }: { order: Order }) {
  const order = useLiveOrder(initial, initial.id)!;
  if (isFinal(order.status)) return null;
  const eta = etaText(order.eta_remaining_minutes);
  return (
    <section aria-label="Your order" className="flex flex-col gap-4 rounded-card border-2 border-ink-900 bg-sky-50 p-5 shadow-card lg:flex-row lg:items-center lg:gap-10 lg:px-6">
      <div className="min-w-0 lg:w-80">
        <p aria-live="polite" className="text-subhead font-bold text-ink-900">
          {statusLabel(order.status)}
        </p>
        <p className="truncate text-meta text-ink-600">
          {order.restaurant.name}
          {eta && ` · about ${eta} to go`}
        </p>
      </div>
      <div className="min-w-0 flex-1">
        <OrderProgressBar status={order.status} />
      </div>
      <Link href={`/orders/${order.id}`} className={`${btnDark} self-start lg:self-auto`}>
        Track order
      </Link>
    </section>
  );
}
