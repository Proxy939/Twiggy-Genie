"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/layout/app-header";
import { CuisineTiles } from "@/components/restaurants/cuisine-tiles";
import { OrderAgain } from "@/components/restaurants/order-again";
import { PromoBanners } from "@/components/restaurants/promo-banners";
import { RestaurantGrid } from "@/components/restaurants/restaurant-grid";
import { ActiveOrderBar } from "@/components/tracking/active-order-bar";
import { EmptyState } from "@/components/ui/alert";
import { SectionHeader } from "@/components/ui/section-header";
import { btn, btnQuiet } from "@/components/ui/styles";
import { useMe } from "@/hooks/use-me";
import { listOrders, searchRestaurants } from "@/lib/api/client";
import { isFinal, type RestaurantLike } from "@/lib/utils/format";
import { readRecent } from "@/lib/utils/recent";
import type { Me, Order } from "@/types/api";

export default function HomePage() {
  const [me] = useMe(false);
  return (
    <div className="min-h-dvh bg-cream">
      <AppHeader me={me} />
      <main className="page-container flex flex-col gap-section pb-section pt-6">
        {me ? <SignedInHome me={me} /> : me === null && <SignedOutHome />}
      </main>
    </div>
  );
}

function SignedOutHome() {
  return (
    <>
      <div className="flex flex-col gap-6">
        <h1 className="text-title font-bold text-ink-900">Order food in your city</h1>
        <PromoBanners signedIn={false} />
      </div>
      <CuisineTiles />
      <EmptyState
        title="Sign in to see restaurants near you"
        body="Menus, delivery times and dish suggestions depend on your city, diet and allergies."
        action={
          <div className="mt-2 flex flex-wrap gap-2">
            <Link href="/login" className={btn}>
              Sign in
            </Link>
            <Link href="/signup" className={btnQuiet}>
              Create account
            </Link>
          </div>
        }
      />
    </>
  );
}

function SignedInHome({ me }: { me: Me }) {
  const p = me.profile;
  const name = p.name?.trim();
  const [orders, setOrders] = useState<Order[]>([]);
  const [recent, setRecent] = useState<RestaurantLike[]>([]);
  useEffect(() => {
    listOrders().then(setOrders, () => {}); // no orders bar or Order again when the list fails
    setRecent(readRecent()); // localStorage, so only after mount
  }, []);
  const active = orders
    .filter((o) => !isFinal(o.status))
    .sort((a, b) => Date.parse(b.placed_at) - Date.parse(a.placed_at))[0];

  return (
    <>
      <div className="flex flex-col gap-6">
        {active && <ActiveOrderBar key={active.id} order={active} />}
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
          <h1 className="text-title font-bold text-ink-900">What are you craving{name ? `, ${name}` : ""}?</h1>
          <p className="text-body text-ink-600">
            Delivering to <span className="font-semibold text-ink-900">{p.address_text ? `${p.address_text}, ${p.city}` : p.city}</span>
            {" "}
            <span className="whitespace-nowrap">
              {"· "}
              <Link href="/profile" className="font-semibold text-ink-900 underline underline-offset-2 hover:text-brand-600">
                Change
              </Link>
            </span>
          </p>
        </div>
        <PromoBanners signedIn />
      </div>
      <CuisineTiles />
      {recent.length > 0 && (
        <section>
          <SectionHeader title="Recently viewed" />
          <RestaurantGrid items={recent} rail />
        </section>
      )}
      <Rail title={`Open now in ${p.city}`} query={{}} />
      <Rail title="Top rated" description="Rated 4.5 and above" query={{ min_rating: "4.5" }} />
      <Rail title="Dishes in 30 minutes or less" query={{ max_eta_minutes: "30" }} showMatches />
      <Rail title="Dishes up to ₹300" query={{ max_price: "300" }} showMatches />
      <Rail title="Vegetarian picks" description="Restaurants with vegetarian dishes" query={{ veg_only: "true" }} />
      <OrderAgain orders={orders} />
    </>
  );
}

/** One row of a real search. Hidden when the search fails or finds nothing; "See all" opens the same filters. */
function Rail({ title, description, query, showMatches }: { title: string; description?: string; query: Record<string, string>; showMatches?: boolean }) {
  const [items, setItems] = useState<RestaurantLike[] | null>(null);
  const key = new URLSearchParams(query).toString();
  useEffect(() => {
    let live = true;
    searchRestaurants({ ...Object.fromEntries(new URLSearchParams(key)), limit: "5" }).then(
      (d) => live && setItems(d.results),
      () => live && setItems([]),
    );
    return () => {
      live = false;
    };
  }, [key]);
  if (items?.length === 0) return null;
  return (
    <section>
      <SectionHeader title={title} description={description} href={key ? `/restaurants?${key}` : "/restaurants"} />
      <RestaurantGrid items={items} rail showMatches={showMatches} />
    </section>
  );
}
