"use client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Nav } from "@/components/ui/nav";
import { Timeline } from "@/components/tracking/timeline";
import { useMe } from "@/hooks/use-me";
import { useLiveOrder } from "@/hooks/use-live-order";
import { getOrder } from "@/lib/api/client";
import { isFinal, rupees, statusLabel } from "@/lib/utils/format";
import type { Order } from "@/types/api";

function Tracking({ initial }: { initial: Order }) {
  const order = useLiveOrder(initial, initial.id)!;
  const a = order.delivery_address;
  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">Order from {order.restaurant.name}</h1>
        <p aria-live="polite" data-testid="tracking-status" className="text-lg">
          {statusLabel(order.status)}
          {!isFinal(order.status) && `, about ${order.eta_remaining_minutes} min to go`}
        </p>
      </div>
      <div className="grid gap-8 md:grid-cols-2">
        <Timeline order={order} />
        <div className="flex flex-col gap-3">
          <ul className="divide-y divide-neutral-200">
            {order.items.map((i) => (
              <li key={i.dish_id} className="flex justify-between gap-3 py-1.5">
                <span>
                  {i.quantity} × {i.name}
                </span>
                <span className="tabular-nums">{rupees(i.quantity * i.unit_price_inr)}</span>
              </li>
            ))}
          </ul>
          <p className="flex justify-between border-t border-neutral-300 pt-2 font-semibold">
            <span>Total</span>
            <span className="tabular-nums">{rupees(order.total_inr)}</span>
          </p>
          <p className="text-neutral-600">Deliver to {a.address_text ? `${a.address_text}, ${a.city}` : a.city}</p>
        </div>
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
    <>
      <Nav me={me} />
      <main className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-6">
        {error && <p role="alert" className="text-chilli-700">{error}</p>}
        {order && <Tracking initial={order} />}
      </main>
    </>
  );
}
