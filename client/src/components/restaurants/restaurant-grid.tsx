import { Skeleton } from "@/components/ui/skeleton";
import { cardGrid } from "@/components/ui/styles";
import { restaurantPhoto } from "@/lib/images";
import type { RestaurantLike } from "@/lib/utils/format";
import { RestaurantCard } from "./restaurant-card";

// A rail is one row of the grid: 2 cards below lg, 3 at lg, 4 at xl, 5 at 2xl.
const RAIL_HIDE = ["", "", "max-lg:hidden", "hidden xl:block", "hidden 2xl:block"];

export function RestaurantGrid({
  items,
  loading = false,
  rail = false,
  showMatches = false,
}: {
  items: RestaurantLike[] | null;
  loading?: boolean;
  rail?: boolean;
  showMatches?: boolean;
}) {
  const hide = (i: number) => (rail ? (RAIL_HIDE[i] ?? "hidden") : "");
  if (loading || !items) {
    return (
      <ul aria-hidden className={cardGrid}>
        {Array.from({ length: rail ? 5 : 10 }, (_, i) => (
          <li key={i} className={`flex flex-col gap-2 ${hide(i)}`}>
            <Skeleton className="aspect-card rounded-card" />
            <Skeleton className="mt-1 h-5 w-2/3" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-1/3" />
          </li>
        ))}
      </ul>
    );
  }
  const used = new Set<string>(); // neighbours of one cuisine get different photos
  return (
    <ul className={cardGrid}>
      {items.slice(0, rail ? 5 : undefined).map((r, i) => {
        const photo = restaurantPhoto(r.id, r.cuisine, used);
        used.add(photo);
        return (
          <li key={r.id} className={hide(i)}>
            <RestaurantCard r={r} photo={photo} showMatches={showMatches} />
          </li>
        );
      })}
    </ul>
  );
}
