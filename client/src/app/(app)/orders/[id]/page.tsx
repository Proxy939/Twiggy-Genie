"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { OrderSummary } from "@/components/checkout/order-summary";
import { AppHeader } from "@/components/layout/app-header";
import { RouteDiagram } from "@/components/tracking/route-diagram";
import { OrderProgressBar, Timeline } from "@/components/tracking/timeline";
import { EmptyState, InlineAlert } from "@/components/ui/alert";
import { Dialog } from "@/components/ui/dialog";
import { GenerateReveal } from "@/components/ui/generate-reveal";
import { SparkIcon } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { btn, btnQuiet, btnText, card } from "@/components/ui/styles";
import { useLiveOrder } from "@/hooks/use-live-order";
import { useMe } from "@/hooks/use-me";
import { ApiError, cancelOrder, getOrder } from "@/lib/api/client";
import { etaText, statusLabel } from "@/lib/utils/format";
import { openGenie } from "@/stores/genie";
import type { Order } from "@/types/api";

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

// Status panel first in the DOM (it holds the h1 and comes first on phones); at lg+ it moves to the right column.
const LEFT = "flex min-w-0 flex-col gap-6 lg:col-span-7 lg:col-start-1 lg:row-start-1";
const RIGHT = "lg:sticky lg:top-[calc(var(--spacing-header)+1rem)] lg:col-span-5 lg:col-start-8 lg:row-start-1";

function etaSentence(o: Order) {
  if (o.status === "CANCELLED") return o.cancelled_at ? `Cancelled at ${time(o.cancelled_at)}` : "Cancelled";
  if (o.status === "DELIVERED") {
    const at = o.timeline.find((s) => s.status === "DELIVERED" && s.reached)?.at;
    return at ? `Delivered at ${time(at)}` : "Delivered";
  }
  const eta = etaText(o.eta_remaining_minutes);
  return eta ? `Arrives in about ${eta}` : "Due now";
}

function Tracking({ initial }: { initial: Order }) {
  const live = useLiveOrder(initial, initial.id)!;
  const [cancelled, setCancelled] = useState<Order | null>(null);
  const [asking, setAsking] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelErr, setCancelErr] = useState("");

  const order = cancelled ?? live;
  const a = order.delivery_address;
  const addr = a.address_text ? `${a.address_text}, ${a.city}` : a.city;

  async function onCancel() {
    setCancelling(true);
    setCancelErr("");
    try {
      setCancelled(await cancelOrder(order.id));
    } catch (e) {
      setCancelErr(e instanceof Error ? e.message : "Couldn't cancel this order.");
    } finally {
      setCancelling(false);
      setAsking(false);
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-12 lg:gap-8">
      <GenerateReveal onceKey="order:summary" duration={1300} className={RIGHT}>
        <section aria-labelledby="order-title" className={`${card} flex flex-col gap-6 p-5 lg:p-6`}>
        <div className="flex flex-col gap-1">
          <p className="text-meta text-ink-600">Order from {order.restaurant.name}</p>
          <h1 id="order-title" aria-live="polite" data-testid="tracking-status" className="text-title font-bold text-ink-900">
            {statusLabel(order.status)}
          </h1>
          <p className="text-subhead tabular-nums text-ink-700">{etaSentence(order)}</p>
        </div>
        <OrderProgressBar status={order.status} />
        <Timeline order={order} />
        <dl className="grid gap-3 border-t border-line-200 pt-5 text-meta sm:grid-cols-2">
          <div>
            <dt className="text-ink-600">Deliver to</dt>
            <dd className="font-semibold text-ink-900">{addr}</dd>
          </div>
          <div>
            <dt className="text-ink-600">Payment</dt>
            <dd className="font-semibold text-ink-900">Pay on delivery (demo)</dd>
          </div>
        </dl>
        {cancelErr && <InlineAlert tone="error">{cancelErr}</InlineAlert>}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => openGenie(`Where is my order from ${order.restaurant.name}?`)} className={btnQuiet}>
            <SparkIcon width={18} height={18} className="text-saffron-500" />
            Ask Genie about this order
          </button>
          {order.cancellable && (
            <button type="button" onClick={() => setAsking(true)} className={btnQuiet}>
              Cancel order
            </button>
          )}
        </div>
        </section>
      </GenerateReveal>

      <div className={LEFT}>
        <GenerateReveal onceKey="order:route" delay={180} duration={1300}>
          <RouteDiagram status={order.status} restaurant={order.restaurant.name} address={addr} />
        </GenerateReveal>
        <OrderSummary
          restaurantName={order.restaurant.name}
          items={order.items.map((i) => ({ name: i.name, quantity: i.quantity, lineTotal: i.quantity * i.unit_price_inr }))}
          total={order.total_inr}
        />
      </div>

      <Dialog open={asking} onClose={() => setAsking(false)} label="Cancel this order?" className="max-w-confirm">
        <div className="flex flex-col gap-3 p-6">
          <h2 className="text-heading font-bold text-ink-900">Cancel this order?</h2>
          <p className="text-body text-ink-700">Your order from {order.restaurant.name} will be cancelled. You can&apos;t undo this.</p>
          <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
            <button type="button" onClick={() => setAsking(false)} className={btnText}>
              Keep order
            </button>
            <button type="button" onClick={onCancel} disabled={cancelling} aria-busy={cancelling} className={btn}>
              Cancel order
            </button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const [me] = useMe();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<Error | null>(null);
  useEffect(() => {
    if (me) getOrder(id).then(setOrder, setError);
  }, [me, id]);
  const notFound = error instanceof ApiError && error.status === 404;

  return (
    <div className="min-h-dvh bg-cream">
      <AppHeader me={me} />
      <main className="page-container pt-6 pb-section">
        {error ? (
          <EmptyState
            title={notFound ? "We couldn't find that order." : "We couldn't load this order."}
            body={notFound ? undefined : error.message}
            action={
              <Link href="/home" className={btnText}>
                Back to home
              </Link>
            }
          />
        ) : order ? (
          <Tracking initial={order} />
        ) : (
          <div aria-busy className="grid items-start gap-6 lg:grid-cols-12 lg:gap-8">
            <span className="sr-only">Loading order…</span>
            <Skeleton className="aspect-route rounded-card lg:col-span-7" />
            <Skeleton className="h-96 rounded-card lg:col-span-5" />
          </div>
        )}
      </main>
    </div>
  );
}
