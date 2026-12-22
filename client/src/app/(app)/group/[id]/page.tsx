"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { GroupCart } from "@/components/cart/group-cart";
import { GroupChat } from "@/components/cart/group-chat";
import { DishCard } from "@/components/dishes/dish-card";
import { DishModal } from "@/components/dishes/dish-modal";
import { AppHeader } from "@/components/layout/app-header";
import { EmptyState } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { btn, btnText, card } from "@/components/ui/styles";
import { useMe } from "@/hooks/use-me";
import { addGroupItem, ApiError, getGroup, getMenu } from "@/lib/api/client";
import { baseName, groupDishes } from "@/lib/utils/menu";
import { toast } from "@/stores/toast";
import type { GroupCart as Group, MenuOut } from "@/types/api";
// Same columns as the menu page at lg: dishes | cart.
const REGIONS = "grid gap-8 lg:grid-cols-[minmax(0,1fr)_var(--container-cart)]";
const DISH_GRID = "grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3";
/** A friend's page for a shared cart: the owner's restaurant menu on the left, the shared cart on the right. */
export default function GroupPage() {
  const { id } = useParams<{ id: string }>();
  const [me] = useMe();
  const [group, setGroup] = useState<Group | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [menu, setMenu] = useState<MenuOut | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const active = group?.status === "active";
  useEffect(() => {
    if (!me) return;
    const load = () =>
      getGroup(id).then(
        (g) => {
          setGroup(g);
          setError(null);
        },
        (e) => setError(e instanceof ApiError ? e : new ApiError(0, "Couldn't reach the server. Try again.")),
      );
    load();
    // shortcut: 4 s polling, no push; switch to SSE if groups get large or latency matters
    const t = setInterval(() => active && document.visibilityState === "visible" && load(), 4000);
    return () => clearInterval(t);
  }, [me, id, active]);
  const restaurantId = group?.restaurant?.id;
  useEffect(() => {
    if (me && restaurantId && active) getMenu(restaurantId).then(setMenu, () => setMenu(null));
  }, [me, restaurantId, active]);
  async function add(dishId: string, qty: number, name: string) {
    if (!group?.cart_id) return false;
    setBusyId(dishId);
    try {
      setGroup(await addGroupItem(group.cart_id, dishId, qty));
      toast(`Added ${qty} × ${name}`);
      return true;
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't add that dish.", "error");
      throw e;
    } finally {
      setBusyId(null);
    }
  }
  const owner = group?.owner_name ?? "";
  const dishes = menu?.dishes ?? [];
  const inCart = (dishId: string) => group?.items.find((i) => i.dish_id === dishId)?.quantity ?? 0;
  const openDish = dishes.find((d) => d.id === openId) ?? null;
  return (
    <div className="min-h-dvh bg-cream">
      <AppHeader me={me} />
      <main className="page-container pt-6 pb-section">
        {error ? (
          <div className="max-w-xl">
            <EmptyState
              title={error.status === 404 ? "You're not part of this group order" : "Couldn't load this group order"}
              body={error.status === 404 ? "Open the link your friend sent to join it." : error.message}
              action={
                <Link href="/home" className={`${btnText} -ml-2.5`}>
                  Go to home
                </Link>
              }
            />
          </div>
        ) : !group ? (
          <div aria-busy className={REGIONS}>
            <span className="sr-only">Loading the group order…</span>
            <Skeleton className="h-80 rounded-card" />
            <Skeleton className="h-80 rounded-card" />
          </div>
        ) : (
          <>
            <h1 className="text-title font-bold text-ink-900">{owner}&apos;s group order</h1>
            <p className="mt-1 text-body text-ink-600">
              {active ? `Add your dishes. ${owner} places the order.` : `From ${group.restaurant?.name ?? "this restaurant"}.`}
            </p>
            <div className={`mt-6 ${REGIONS}`}>
              <div className="flex min-w-0 flex-col gap-6">
                {!active ? (
                  <section className={`${card} flex flex-col gap-2 p-6`}>
                    <h2 className="text-heading text-ink-900">{owner} placed the order</h2>
                    <p className="text-body text-ink-600">Your dishes are part of it.</p>
                    {group.order_id && (
                      <Link href={`/orders/${group.order_id}`} className={`${btn} mt-2 self-start`}>
                        Track the order
                      </Link>
                    )}
                  </section>
                ) : !group.restaurant ? (
                  <EmptyState
                    title={`${owner} hasn't picked a restaurant yet`}
                    body="The menu shows up here after the first dish is added."
                  />
                ) : !menu ? (
                  <div className={DISH_GRID}>
                    {[0, 1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-64 rounded-card" />
                    ))}
                  </div>
                ) : (
                  <>
                    <h2 className="text-heading text-ink-900">Menu from {menu.restaurant.name}</h2>
                    <div className={DISH_GRID}>
                      {groupDishes(dishes).map((g) => {
                        const primary = g.dishes.find((d) => d.allowed_for_you) ?? g.dishes[0];
                        return (
                          <DishCard
                            key={g.id}
                            d={primary}
                            cuisine={menu.restaurant.cuisine}
                            photo
                            qty={g.dishes.reduce((sum, d) => sum + inCart(d.id), 0)}
                            busy={busyId === primary.id}
                            closed={!menu.restaurant.is_open}
                            optionCount={g.dishes.length}
                            onOpen={() => setOpenId(primary.id)}
                            onAdd={() => add(primary.id, 1, primary.name).catch(() => {})}
                          />
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
              <aside
                aria-label="Shared cart"
                className={`${card} flex flex-col gap-4 self-start p-5 lg:sticky lg:top-[calc(var(--spacing-header)+1rem)]`}
              >
                <h2 className="text-subhead font-bold text-ink-900">{group.restaurant?.name ?? "Shared cart"}</h2>
                <GroupCart group={group} onChange={setGroup} />
                {group.cart_id && (
                  <div className="border-t border-line-200 pt-4">
                    <GroupChat cartId={group.cart_id} />
                  </div>
                )}
              </aside>
            </div>
          </>
        )}
      </main>
      <DishModal
        dish={openDish}
        variants={openDish ? dishes.filter((d) => baseName(d.name) === baseName(openDish.name)) : []}
        cuisine={menu?.restaurant.cuisine ?? ""}
        closed={!menu?.restaurant.is_open}
        onClose={() => setOpenId(null)}
        add={add}
      />
    </div>
  );
}
