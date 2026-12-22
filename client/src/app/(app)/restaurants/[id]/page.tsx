"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CartPanel } from "@/components/cart/cart-panel";
import { MixedRestaurantDialog } from "@/components/cart/mixed-restaurant-dialog";
import { DishCard } from "@/components/dishes/dish-card";
import { DishModal } from "@/components/dishes/dish-modal";
import { MenuNav } from "@/components/dishes/menu-nav";
import { MenuToolbar, NO_FILTERS } from "@/components/dishes/menu-toolbar";
import { AppHeader } from "@/components/layout/app-header";
import { RestaurantHero } from "@/components/restaurants/restaurant-hero";
import { EmptyState } from "@/components/ui/alert";
import { GenerateReveal } from "@/components/ui/generate-reveal";
import { Skeleton } from "@/components/ui/skeleton";
import { btn, btnText } from "@/components/ui/styles";
import { useAddToCart } from "@/hooks/use-add-to-cart";
import { useMe } from "@/hooks/use-me";
import { ApiError, getMenu } from "@/lib/api/client";
import { rupees } from "@/lib/utils/format";
import { baseName, groupDishes } from "@/lib/utils/menu";
import { pushRecent } from "@/lib/utils/recent";
import { itemCount, openCartDrawer, useCart } from "@/stores/cart";
import type { MenuOut } from "@/types/api";

// xl+: menu rail | dishes | cart. lg: dishes | cart, chip nav. Below lg: one column, chip nav and a "View cart" bar.
const REGIONS =
  "grid gap-8 lg:grid-cols-[minmax(0,1fr)_var(--container-cart)] xl:grid-cols-[var(--container-menu-nav)_minmax(0,1fr)_var(--container-cart)]";
// The photo card spans two rows of compact variant cards from sm.
const DISH_GRID = "grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3";
const NOT_FOUND = ["E_RESTAURANT_NOT_FOUND", "E_NOT_FOUND"];

export default function MenuPage() {
  const { id } = useParams<{ id: string }>();
  const [me] = useMe();
  const [menu, setMenu] = useState<MenuOut | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [openId, setOpenId] = useState<string | null>(null);
  const cart = useCart();
  const count = itemCount(cart);
  const r = menu?.restaurant;
  const { add, busyId, pending, confirmReplace, cancelReplace } = useAddToCart(r?.name ?? "");

  useEffect(() => {
    if (!me) return;
    getMenu(id).then((m) => {
      setMenu(m);
      pushRecent(m.restaurant);
    }, setError);
  }, [me, id]);

  const dishes = menu?.dishes ?? [];
  const q = filters.q.trim().toLowerCase();
  const groups = groupDishes(
    dishes.filter(
      (d) =>
        (!filters.suits || d.allowed_for_you) &&
        (!filters.veg || d.veg_type === "veg") &&
        (!filters.jain || d.jain_friendly) &&
        (!q || d.name.toLowerCase().includes(q)),
    ),
  );
  const nav = groups.map((g) => ({ id: g.id, name: g.name, count: g.dishes.length }));
  const eta = dishes.length ? Math.min(...dishes.map((d) => d.eta_minutes)) : null;
  const inCart = (dishId: string) => cart?.items.find((i) => i.dish_id === dishId)?.quantity ?? 0;
  const notFound = error instanceof ApiError && (error.status === 404 || NOT_FOUND.includes(error.code ?? ""));

  return (
    <div className="flex min-h-dvh flex-col bg-cream">
      <AppHeader me={me} />
      <main className="page-container flex-1 pt-6 pb-28 lg:pb-16">
        {error ? (
          <EmptyState
            title={notFound ? "We couldn't find that restaurant." : "We couldn't load this menu."}
            body={notFound ? undefined : error.message}
            action={
              <Link href="/restaurants" className={btnText}>
                Back to restaurants
              </Link>
            }
          />
        ) : !r ? (
          <MenuSkeleton />
        ) : (
          <>
            <GenerateReveal onceKey="restaurant:detail" duration={1300}>
              <RestaurantHero r={r} eta={eta} />
            </GenerateReveal>
            <div className={`mt-8 ${REGIONS}`}>
              <MenuNav layout="rail" groups={nav} className="hidden xl:block" />
              <div className="flex min-w-0 flex-col gap-6">
                <MenuToolbar value={filters} onChange={setFilters} />
                {groups.length > 0 && <MenuNav layout="chips" groups={nav} className="xl:hidden" />}
                {groups.length > 0 && (
                  <div className={DISH_GRID}>
                    {groups.map((g) => {
                      const primary = g.dishes.find((d) => d.allowed_for_you) ?? g.dishes[0];
                      const groupQty = g.dishes.reduce((sum, d) => sum + inCart(d.id), 0);
                      return (
                        <div
                          key={g.id}
                          id={`g-${g.id}`}
                          className="scroll-mt-[calc(var(--spacing-header)+5rem)] xl:scroll-mt-[calc(var(--spacing-header)+1.5rem)]"
                        >
                          <DishCard
                            d={primary}
                            cuisine={r.cuisine}
                            photo
                            qty={groupQty}
                            busy={busyId === primary.id}
                            closed={!r.is_open}
                            optionCount={g.dishes.length}
                            onOpen={() => setOpenId(primary.id)}
                            onAdd={() => add(primary.id, 1, primary.name).catch(() => {})}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
                {groups.length === 0 && (
                  <EmptyState
                    title="No dishes match."
                    body="Try another name or turn off a filter."
                    action={
                      <button type="button" onClick={() => setFilters(NO_FILTERS)} className={btnText}>
                        Clear filters
                      </button>
                    }
                  />
                )}
              </div>
              <CartPanel
                showCheckout
                className="sticky top-[calc(var(--spacing-header)+1rem)] hidden max-h-[calc(100dvh-var(--spacing-header)-2rem)] self-start rounded-card border-2 border-ink-900 bg-white p-5 shadow-card lg:flex"
              />
            </div>
          </>
        )}
      </main>

      {count > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t-2 border-ink-900 bg-cream px-gutter py-3 lg:hidden">
          <button type="button" onClick={openCartDrawer} className={`${btn} w-full tabular-nums`}>
            View cart · {count} {count === 1 ? "item" : "items"} · {rupees(cart!.total_inr)}
          </button>
        </div>
      )}

      {/* The dish dialog comes first so it closes (and returns focus) before the replace dialog opens. */}
      {(() => {
        const openDish = dishes.find((d) => d.id === openId) ?? null;
        const openVariants = openDish ? dishes.filter((d) => baseName(d.name) === baseName(openDish.name)) : [];
        return (
          <DishModal
            dish={openDish}
            variants={openVariants}
            cuisine={r?.cuisine ?? ""}
            closed={!r?.is_open}
            onClose={() => setOpenId(null)}
            add={add}
          />
        );
      })()}
      <MixedRestaurantDialog
        open={!!pending}
        restaurantName={r?.name ?? ""}
        message={pending?.message ?? ""}
        busy={!!pending && busyId === pending.dishId}
        onReplace={confirmReplace}
        onKeep={cancelReplace}
      />
    </div>
  );
}

function MenuSkeleton() {
  return (
    <div aria-busy className="flex flex-col gap-10">
      <span className="sr-only">Loading menu…</span>
      <Skeleton className="h-50 rounded-banner lg:h-64" />
      <div className={REGIONS}>
        <div className="hidden flex-col gap-3 xl:flex">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-6" />
          ))}
        </div>
        <div className={DISH_GRID}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex flex-col gap-3">
              <Skeleton className="aspect-dish rounded-card" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ))}
        </div>
        <Skeleton className="hidden h-80 rounded-card lg:block" />
      </div>
    </div>
  );
}
