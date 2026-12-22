import type { RefObject } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cardGrid } from "@/components/ui/styles";
import { restaurantPhoto } from "@/lib/images";
import type { RestaurantLike } from "@/lib/utils/format";
import { RestaurantCard } from "./restaurant-card";

const RAIL_TRACK =
  "no-scrollbar -mx-gutter flex snap-x snap-mandatory gap-5 overflow-x-auto px-gutter pt-1 pb-2.5 scroll-smooth md:mx-0 md:px-0";
const RAIL_ITEM = "w-72 shrink-0 snap-start sm:w-76 lg:w-80";

export function RestaurantGrid({
  items,
  loading = false,
  rail = false,
  showMatches = false,
  railRef,
}: {
  items: RestaurantLike[] | null;
  loading?: boolean;
  rail?: boolean;
  showMatches?: boolean;
  railRef?: RefObject<HTMLUListElement | null>;
}) {
  if (loading || !items) {
    return (
      <ul aria-hidden className={rail ? RAIL_TRACK : cardGrid}>
        {Array.from({ length: rail ? 6 : 10 }, (_, i) => (
          <li key={i} className={`flex flex-col gap-2 ${rail ? RAIL_ITEM : ""}`}>
            <Skeleton className="aspect-card rounded-card border-2 border-ink-900/15" />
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
    <ul ref={rail ? railRef : undefined} className={rail ? RAIL_TRACK : cardGrid}>
      {items.map((r) => {
        const photo = restaurantPhoto(r.id, r.cuisine, used);
        used.add(photo);
        return (
          <li key={r.id} className={rail ? RAIL_ITEM : ""}>
            <RestaurantCard r={r} photo={photo} showMatches={showMatches} />
          </li>
        );
      })}
    </ul>
  );
}
