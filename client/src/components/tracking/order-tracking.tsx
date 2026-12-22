"use client";
import type { ReactNode } from "react";
import { OrderProgressBar } from "@/components/tracking/timeline";
import { Receipt } from "@/components/tracking/receipt";
import { TrackingMap } from "@/components/tracking/tracking-map";
import { CarIcon, CheckIcon, UserIcon } from "@/components/ui/icons";
import { card } from "@/components/ui/styles";
import { etaText, statusLabel } from "@/lib/utils/format";
import { arrivalWindow, partnerName } from "@/lib/utils/tracking";
import type { Order } from "@/types/api";

const time = (d: string | Date) => new Date(d).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

function Arrival({ o }: { o: Order }) {
  if (o.status === "CANCELLED") return <>{o.cancelled_at ? `Cancelled at ${time(o.cancelled_at)}` : "Cancelled"}</>;
  if (o.status === "DELIVERED") {
    const at = o.timeline.find((s) => s.status === "DELIVERED" && s.reached)?.at;
    return <>{at ? `Delivered at ${time(at)}` : "Delivered"}</>;
  }
  // eta_minutes is the delivery estimate; the timeline is the sped-up demo simulation, so it is labelled as such.
  const eta = etaText(o.eta_minutes);
  const w = arrivalWindow(o);
  const left = etaText(o.eta_remaining_minutes);
  return (
    <>
      {eta ? (
        <>
          Delivery estimate: <b className="font-bold text-ink-900">about {eta}</b>
        </>
      ) : (
        "No delivery estimate"
      )}
      <span className="block text-meta text-ink-600">
        Demo simulation: {w ? `arrives about ${time(w[0])}` : left ? `arrives in about ${left}` : "due now"}
      </span>
    </>
  );
}

/**
 * The order view shared by the chat card and /orders/<id>: demo map, status, arrival time, 4-step bar,
 * demo partner and the order details. `page` lays it out as map left, sheet right; the chat stacks it.
 */
export function OrderTracking({
  order,
  page = false,
  showMap = true,
  children,
}: {
  order: Order;
  page?: boolean;
  showMap?: boolean;
  children?: ReactNode;
}) {
  const title = statusLabel(order.status);

  const sheet = (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <p className="text-meta text-ink-600">Order from {order.restaurant.name}</p>
        {page ? (
          <h1 aria-live="polite" data-testid="tracking-status" className="text-title font-bold text-ink-900">
            {title}
          </h1>
        ) : (
          <p aria-live="polite" data-testid="order-status" className="text-subhead font-bold text-ink-900">
            {title}
          </p>
        )}
        <p className={`${page ? "text-subhead" : "text-body"} tabular-nums text-ink-700`}>
          <Arrival o={order} />
        </p>
      </div>
      <OrderProgressBar status={order.status} />
      {order.status === "DELIVERED" && (
        <p
          role="status"
          data-testid="delivered-confirmation"
          className="flex items-center gap-2.5 rounded-thumb border-2 border-leaf-600 bg-leaf-50 px-3.5 py-2.5 text-body font-semibold text-leaf-700"
        >
          <CheckIcon width={20} height={20} className="shrink-0" />
          Delivered. Enjoy your food from {order.restaurant.name}.
        </p>
      )}
      {order.status !== "CANCELLED" && (
        <div className="flex items-center gap-3 border-t border-line-200 pt-4">
          <UserIcon width={20} height={20} className="shrink-0 text-ink-600" />
          <div className="flex min-w-0 flex-col">
            <span className="text-meta text-ink-600">Delivery partner</span>
            <span className="flex flex-wrap items-center gap-2 text-body font-semibold text-ink-900">
              {partnerName(order.id)}
              <span className="rounded-full border border-ink-900/30 px-2 text-xs font-bold text-ink-700">Demo</span>
            </span>
          </div>
          <span className="ml-auto inline-flex items-center gap-1.5 text-meta font-medium text-ink-700">
            <CarIcon width={18} height={18} />
            Car
          </span>
        </div>
      )}
      <Receipt receipt={order.receipt} status={order.status} />
      {children}
    </div>
  );

  if (!page) {
    return (
      <div className="flex flex-col gap-4">
        {showMap && <TrackingMap order={order} chat />}
        {sheet}
      </div>
    );
  }
  // Sheet first in the DOM (it holds the h1 and comes first on phones); at lg+ it moves to the right column.
  return (
    <div className="grid items-start gap-6 lg:grid-cols-12 lg:gap-8">
      <section
        aria-label="Order status"
        className={`${card} p-5 lg:sticky lg:top-[calc(var(--spacing-header)+1rem)] lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:p-6`}
      >
        {sheet}
      </section>
      {showMap && <TrackingMap order={order} className="lg:col-span-7 lg:col-start-1 lg:row-start-1" />}
    </div>
  );
}
