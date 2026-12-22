"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/layout/app-header";
import { EmptyState } from "@/components/ui/alert";
import { ChevronRightIcon } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { btnQuiet, btnText, card } from "@/components/ui/styles";
import { useMe } from "@/hooks/use-me";
import { listOrders } from "@/lib/api/client";
import { rupees, statusLabel } from "@/lib/utils/format";
import type { Order } from "@/types/api";

const placed = (iso: string) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
const itemCount = (o: Order) => o.items.reduce((n, i) => n + i.quantity, 0);

/** Your recent orders (the server returns the latest 20). Each opens its tracking view. */
export default function OrdersPage() {
  const [me] = useMe();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<Error | null>(null);
  useEffect(() => {
    if (me) listOrders().then(setOrders, setError);
  }, [me]);

  return (
    <div className="min-h-dvh bg-cream">
      <AppHeader me={me} />
      <main className="page-container pt-6 pb-section">
        <div className="flex max-w-3xl flex-col gap-6">
          <h1 className="text-title font-bold text-ink-900">Your orders</h1>
          {error ? (
            <EmptyState
              title="We couldn't load your orders."
              body={error.message}
              action={
                <Link href="/home" className={btnText}>
                  Back to home
                </Link>
              }
            />
          ) : !orders ? (
            <div aria-busy className="flex flex-col gap-3">
              <span className="sr-only">Loading orders…</span>
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-20 rounded-card" />
              ))}
            </div>
          ) : orders.length === 0 ? (
            <EmptyState
              title="No orders yet."
              body="Order from a menu, or ask Genie to find something for you."
              action={
                <div className="flex flex-wrap gap-2">
                  <Link href="/restaurants" className={btnQuiet}>
                    Browse restaurants
                  </Link>
                  <Link href="/genie" className={btnQuiet}>
                    Ask Genie
                  </Link>
                </div>
              }
            />
          ) : (
            <ul className={`${card} divide-y-2 divide-ink-900/10 overflow-hidden`}>
              {orders.map((o) => (
                <li key={o.id}>
                  <Link
                    href={`/orders/${o.id}`}
                    className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-surface-50 focus-visible:bg-surface-50 focus-visible:outline-none"
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate text-body font-bold text-ink-900">{o.restaurant.name}</span>
                      {o.group && (
                        <span className="text-meta font-semibold text-sky-700">
                          Group order · placed by {o.group.is_owner ? "you" : o.group.owner_name}
                        </span>
                      )}
                      <span className="text-meta tabular-nums text-ink-600">
                        {placed(o.placed_at)} · {itemCount(o)} {itemCount(o) === 1 ? "item" : "items"}
                      </span>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-0.5">
                      <span className="text-body font-semibold tabular-nums text-ink-900">{rupees(o.total_inr)}</span>
                      <span
                        className={`text-meta font-semibold ${
                          o.status === "DELIVERED" ? "text-leaf-700" : o.status === "CANCELLED" ? "text-ink-500" : "text-brand-600"
                        }`}
                      >
                        {statusLabel(o.status)}
                      </span>
                    </div>
                    <ChevronRightIcon className="shrink-0 text-ink-500" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
    </div>
  );
}
