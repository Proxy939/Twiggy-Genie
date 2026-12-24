"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CartBody } from "@/components/cart/cart-body";
import { GroupChat } from "@/components/cart/group-chat";
import { ShareCart } from "@/components/cart/share-cart";
import { HighValueDialog } from "@/components/checkout/high-value-dialog";
import { OrderSummary } from "@/components/checkout/order-summary";
import { PaymentSection } from "@/components/checkout/payment-section";
import { AppHeader } from "@/components/layout/app-header";
import { EmptyState, InlineAlert } from "@/components/ui/alert";
import { GenerateReveal } from "@/components/ui/generate-reveal";
import { MapPinIcon } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { btn, btnText, card } from "@/components/ui/styles";
import { useMe } from "@/hooks/use-me";
import { ApiError, placeOrder, previewOrder } from "@/lib/api/client";
import { etaText, rupees } from "@/lib/utils/format";
import { loadCart, useCart } from "@/stores/cart";
import { addedByMap, useGroup } from "@/stores/group";
import { toast } from "@/stores/toast";
import type { Preview } from "@/types/api";

// A preview's confirmation id can no longer be placed: make a new preview.
const STALE: Record<string, string> = {
  E_CART_CHANGED: "Your cart changed after this summary was made.",
  E_CONFIRMATION_EXPIRED: "This summary expired.",
  E_CONFIRMATION_INVALID: "This summary can't be used.",
  E_CONFIRMATION_REQUIRED: "This summary can't be used.",
  E_CONFIRMATION_USED: "This summary was already used. Check your recent orders before you order again.",
};

const asApi = (e: unknown) => (e instanceof ApiError ? e : new ApiError(0, "Couldn't reach the server. Try again."));

export default function CheckoutPage() {
  const [me] = useMe();
  const cart = useCart();
  const group = useGroup();
  const router = useRouter();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [review, setReview] = useState(0);
  const [placing, setPlacing] = useState(false);
  const [reconfirm, setReconfirm] = useState<"high_value" | "over_budget" | null>(null);
  const placed = useRef(false);

  // A new preview on load and after every cart change, so the summary is always the one that gets placed.
  useEffect(() => {
    if (!me || !cart?.items.length || placed.current) return;
    let live = true;
    setLoading(true);
    setError(null);
    previewOrder().then(
      (p) => live && setPreview(p),
      (e) => {
        if (!live) return;
        setPreview(null);
        setError(asApi(e));
      },
    ).finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [me, cart, review]);

  async function place(confirm?: "high_value" | "over_budget") {
    if (!preview) return;
    setPlacing(true);
    setError(null);
    try {
      const order = await placeOrder(
        preview.confirmation_id,
        confirm === "high_value",
        confirm === "over_budget",
      );
      placed.current = true;
      toast("Order placed");
      router.push(`/orders/${order.id}`);
      loadCart(); // the server emptied the cart
    } catch (e) {
      const err = asApi(e);
      if (err.code === "E_HIGH_VALUE_RECONFIRM") {
        setReconfirm("high_value");
      } else if (err.code === "E_OVER_BUDGET_RECONFIRM") {
        setReconfirm("over_budget");
      } else {
        setReconfirm(null);
        setError(err);
      }
      setPlacing(false);
    }
  }

  // Retry after an error: a failed preview clears `preview`, so it runs again. A failed place keeps it,
  // and placing the same confirmation id again can't make a second order (E_CONFIRMATION_USED).
  function reviewAgain() {
    loadCart(); // the cart may have changed in another tab
    setReview((n) => n + 1);
  }

  const empty = (cart && !cart.items.length && !placed.current) || error?.code === "E_CART_EMPTY";
  const ready = me && cart;
  const lines = preview?.items ?? cart?.items ?? [];
  const total = preview?.total_inr ?? cart?.total_inr ?? 0;
  const addr = preview?.delivery_address ?? me?.profile;
  const eta = etaText(preview?.eta_minutes ?? cart?.eta_minutes);

  return (
    <div className="min-h-dvh bg-cream">
      <AppHeader me={me} />
      <main className="page-container pt-6 pb-section">
        <h1 className="text-title font-bold text-ink-900">Checkout</h1>
        {empty ? (
          <div className="mt-6 max-w-xl">
            <EmptyState
              title="Your cart is empty"
              body="Add dishes from a menu, then come back here to place the order."
              action={
                <Link href="/restaurants" className={`${btn} mt-2`}>
                  Browse restaurants
                </Link>
              }
            />
          </div>
        ) : !ready ? (
          <CheckoutSkeleton />
        ) : (
          <div className="mt-6 grid items-start gap-6 lg:grid-cols-12 lg:gap-8">
            <div className="flex flex-col gap-6 lg:col-span-7">
              <Section title="Your items">
                <ShareCart />
                <CartBody cart={cart} editable summary={false} addedBy={addedByMap(group)} />
                {group?.cart_id && group.members.length > 1 && (
                  <div className="border-t border-line-200 pt-4">
                    <GroupChat cartId={group.cart_id} />
                  </div>
                )}
              </Section>
              <div className="grid gap-6 xl:grid-cols-2">
              <Section
                title="Deliver to"
                action={
                  <Link href="/profile" className={btnText}>
                    Change address
                  </Link>
                }
              >
                <p className="flex items-start gap-2 text-body text-ink-900">
                  <MapPinIcon width={18} height={18} className="mt-0.5 shrink-0 text-brand-600" />
                  {addr?.address_text ? `${addr.address_text}, ${addr.city}` : addr?.city}
                </p>
              </Section>
              <Section title="Delivery time">
                <p className="text-body text-ink-900">
                  {eta ? <span className="tabular-nums">About {eta}</span> : "Not available yet."}
                </p>
              </Section>
              </div>
              <Section title="Payment">
                <PaymentSection />
              </Section>
            </div>

            <div aria-busy={loading} className="lg:sticky lg:top-[calc(var(--spacing-header)+1rem)] lg:col-span-5">
              <GenerateReveal duration={1300}>
                <OrderSummary
                  restaurantName={preview?.restaurant.name ?? cart?.restaurant?.name ?? ""}
                  items={lines.map((i) => ({ name: i.name, quantity: i.quantity, lineTotal: i.line_total_inr }))}
                  total={total}
                  warnings={preview?.warnings.filter((w) => !(w.code === "E_BUDGET_WARNING" && preview.over_budget))}
                >
                  {preview?.over_budget && preview.budget_inr != null && (
                    <InlineAlert tone="warn">
                      Above your {rupees(preview.budget_inr)} budget. You&apos;ll confirm once more before placing.
                    </InlineAlert>
                  )}
                  {error && (
                    <CheckoutError
                      error={error}
                      onReview={reviewAgain}
                      onRetry={preview ? () => place() : reviewAgain}
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => place()}
                    disabled={!preview || loading || placing || !!error}
                    aria-busy={loading || placing}
                    className={`${btn} w-full tabular-nums`}
                  >
                    {placing ? "Placing order…" : `Place order · ${rupees(total)}`}
                  </button>
                </OrderSummary>
              </GenerateReveal>
            </div>
          </div>
        )}
      </main>
      <HighValueDialog
        open={reconfirm !== null}
        total={total}
        highValue={reconfirm === "high_value"}
        budget={preview?.over_budget ? (preview.budget_inr ?? null) : null}
        busy={placing}
        onConfirm={() => place(reconfirm ?? undefined)}
        onClose={() => setReconfirm(null)}
      />
    </div>
  );
}

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className={`${card} flex flex-col gap-4 p-5 lg:p-6`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-subhead font-bold text-ink-900">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** What went wrong and the one step that fixes it. */
function CheckoutError({ error, onReview, onRetry }: { error: ApiError; onReview: () => void; onRetry: () => void }) {
  const stale = STALE[error.code ?? ""];
  // No connection (status 0), rate limit or server error: the same step may work a moment later.
  const retry = error.status === 0 || error.status === 429 || error.status >= 500;
  const action = stale ? (
    <button type="button" onClick={onReview} className={btnText}>
      Review order again
    </button>
  ) : error.code === "E_RESTAURANT_CLOSED" ? (
    <Link href="/restaurants" className={btnText}>
      Find open restaurants
    </Link>
  ) : error.code === "E_OUT_OF_CITY" ? (
    <Link href="/profile" className={btnText}>
      Change city
    </Link>
  ) : retry ? (
    <button type="button" onClick={onRetry} className={btnText}>
      Try again
    </button>
  ) : undefined;
  return (
    <InlineAlert tone="error" action={action}>
      {stale ?? error.message}
    </InlineAlert>
  );
}

function CheckoutSkeleton() {
  return (
    <div aria-busy className="mt-6 grid items-start gap-6 lg:grid-cols-12 lg:gap-8">
      <span className="sr-only">Loading checkout…</span>
      <div className="flex flex-col gap-6 lg:col-span-7">
        <Skeleton className="h-64 rounded-card" />
        <Skeleton className="h-24 rounded-card" />
        <Skeleton className="h-24 rounded-card" />
      </div>
      <Skeleton className="h-80 rounded-card lg:col-span-5" />
    </div>
  );
}
