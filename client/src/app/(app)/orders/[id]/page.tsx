"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { GroupChat } from "@/components/cart/group-chat";
import { AppHeader } from "@/components/layout/app-header";
import { OrderTracking } from "@/components/tracking/order-tracking";
import { ReceiptPrinter } from "@/components/tracking/receipt-printer";
import { Timeline } from "@/components/tracking/timeline";
import { EmptyState, InlineAlert } from "@/components/ui/alert";
import { Dialog } from "@/components/ui/dialog";
import { GenerateReveal } from "@/components/ui/generate-reveal";
import { SparkIcon } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { btn, btnQuiet, btnText, card } from "@/components/ui/styles";
import { useLiveOrder } from "@/hooks/use-live-order";
import { useMe } from "@/hooks/use-me";
import { ApiError, cancelOrder, getOrder } from "@/lib/api/client";
import { openGenie } from "@/stores/genie";
import type { Order } from "@/types/api";

function Tracking({ initial }: { initial: Order }) {
  const live = useLiveOrder(initial, initial.id)!;
  const [cancelled, setCancelled] = useState<Order | null>(null);
  const [asking, setAsking] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelErr, setCancelErr] = useState("");
  const [printing, setPrinting] = useState(false);

  const order = cancelled ?? live;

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
    <>
      <GenerateReveal onceKey="order:summary" duration={1300}>
        <OrderTracking order={order} page>
          <div className="border-t border-line-200 pt-5">
            <Timeline order={order} />
          </div>
          {cancelErr && <InlineAlert tone="error">{cancelErr}</InlineAlert>}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => openGenie(`Where is my order from ${order.restaurant.name}?`)} className={btnQuiet}>
              <SparkIcon width={18} height={18} className="text-saffron-500" />
              Ask Genie about this order
            </button>
            <button type="button" onClick={() => setPrinting(true)} className={btnQuiet}>
              Download receipt
            </button>
            {order.cancellable && (
              <button type="button" onClick={() => setAsking(true)} className={btnQuiet}>
                Cancel order
              </button>
            )}
          </div>
          {order.group && !order.group.is_owner && (
            <p className="text-meta text-ink-600">
              {order.group.owner_name} placed this group order. Only {order.group.owner_name} can cancel it.
            </p>
          )}
        </OrderTracking>
      </GenerateReveal>
      {order.group && (
        <div className={`${card} mt-6 p-5 lg:w-7/12 lg:p-6`}>
          <GroupChat cartId={order.group.cart_id} />
        </div>
      )}

      <Dialog open={printing} onClose={() => setPrinting(false)} label="Your receipt" className="max-w-confirm">
        <div className="flex flex-col items-center gap-4 p-6">
          <h2 className="self-start text-heading font-bold text-ink-900">Your receipt</h2>
          <ReceiptPrinter receipt={order.receipt} status={order.status} />
          <p className="text-meta text-ink-600">Drag the receipt down to tear it off.</p>
          <div className="flex flex-wrap items-center justify-end gap-2 self-stretch">
            <button type="button" onClick={() => setPrinting(false)} className={btnText}>
              Close
            </button>
            {/* Prints the page's receipt section (see @media print in globals.css); the browser offers Save as PDF. */}
            <button type="button" onClick={() => window.print()} className={btn}>
              Save as PDF
            </button>
          </div>
        </div>
      </Dialog>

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
    </>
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
            <Skeleton className="h-[34rem] rounded-card lg:col-span-5 lg:col-start-8 lg:row-start-1" />
            <Skeleton className="h-[24rem] rounded-card lg:col-span-7 lg:col-start-1 lg:row-start-1 lg:h-[37rem]" />
          </div>
        )}
      </main>
    </div>
  );
}
