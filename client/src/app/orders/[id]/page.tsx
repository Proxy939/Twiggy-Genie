"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { OrderProgressBar, Timeline } from "@/components/tracking/timeline";
import { ArrowLeftIcon, ClockIcon, MapPinIcon, StoreIcon } from "@/components/ui/icons";
import { btnQuiet, Nav } from "@/components/ui/nav";
import { useLiveOrder } from "@/hooks/use-live-order";
import { useMe } from "@/hooks/use-me";
import { cancelOrder, getOrder } from "@/lib/api/client";
import { isFinal, rupees, statusLabel } from "@/lib/utils/format";
import type { Order } from "@/types/api";

function Tracking({ initial }: { initial: Order }) {
  const live = useLiveOrder(initial, initial.id)!;
  const [cancelled, setCancelled] = useState<Order | null>(null);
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
    }
  }

  return (
    <>
      <section className="flex flex-col gap-5 rounded-2xl border border-line-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-bold tracking-[-0.02em] text-ink-900">Order from {order.restaurant.name}</h1>
            <p aria-live="polite" data-testid="tracking-status" className="text-lg font-semibold text-ink-900">
              {statusLabel(order.status)}
              {!isFinal(order.status) && (
                <span className="font-normal text-ink-600">, about {order.eta_remaining_minutes} min to go</span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!isFinal(order.status) && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-100 px-3.5 py-2 text-sm font-semibold tabular-nums text-ink-900">
                <ClockIcon width={15} height={15} className="text-brand-600" />
                {order.eta_remaining_minutes} min
              </span>
            )}
            {order.cancellable && (
              <button type="button" onClick={onCancel} disabled={cancelling} className={btnQuiet}>
                {cancelling ? "Cancelling…" : "Cancel order"}
              </button>
            )}
          </div>
        </div>

        <OrderProgressBar status={order.status} />

        {cancelErr && (
          <p role="alert" className="rounded-xl bg-chilli-50 px-3.5 py-2.5 text-sm font-medium text-chilli-700">
            {cancelErr}
          </p>
        )}
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="flex flex-col gap-4 rounded-2xl border border-line-200 bg-white p-5">
          <h2 className="text-lg font-bold tracking-[-0.015em] text-ink-900">Delivery progress</h2>
          <Timeline order={order} />
        </section>

        <section className="flex flex-col gap-4 rounded-2xl border border-line-200 bg-white p-5">
          <h2 className="text-lg font-bold tracking-[-0.015em] text-ink-900">Order details</h2>

          <div className="flex flex-col gap-2 rounded-xl bg-surface-50 p-3.5 text-sm text-ink-700">
            <p className="flex items-center gap-2 font-semibold text-ink-900">
              <StoreIcon width={15} height={15} className="shrink-0 text-ink-600" />
              {order.restaurant.name}
            </p>
            <p className="flex items-start gap-2">
              <MapPinIcon width={15} height={15} className="mt-0.5 shrink-0 text-brand-600" />
              <span>Deliver to {addr}</span>
            </p>
          </div>

          <ul className="divide-y divide-line-200 text-sm">
            {order.items.map((i) => (
              <li key={i.dish_id} className="flex justify-between gap-3 py-2.5">
                <span className="text-ink-900">
                  <span className="font-semibold tabular-nums">{i.quantity} ×</span> {i.name}
                </span>
                <span className="font-medium tabular-nums text-ink-900">{rupees(i.quantity * i.unit_price_inr)}</span>
              </li>
            ))}
          </ul>

          <p className="flex justify-between border-t border-line-200 pt-3 text-base font-bold text-ink-900">
            <span>Total</span>
            <span className="tabular-nums">{rupees(order.total_inr)}</span>
          </p>
        </section>
      </div>
    </>
  );
}

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const [me] = useMe();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (me) getOrder(id).then(setOrder, (e) => setError(e.message));
  }, [me, id]);
  return (
    <div className="min-h-dvh bg-surface-50/50">
      <Nav me={me} />
      <main className="mx-auto flex max-w-4xl flex-col gap-5 px-4 py-6 sm:px-6">
        <Link
          href="/"
          className="inline-flex self-start items-center gap-1.5 rounded-full border border-line-200 bg-white px-3.5 py-1.5 text-sm font-semibold text-ink-900 hover:bg-surface-100"
        >
          <ArrowLeftIcon width={15} height={15} />
          Back to chat
        </Link>
        {error && (
          <p role="alert" className="rounded-xl bg-chilli-50 px-4 py-3 text-sm font-medium text-chilli-700">
            {error}
          </p>
        )}
        {order && <Tracking initial={order} />}
      </main>
    </div>
  );
}
