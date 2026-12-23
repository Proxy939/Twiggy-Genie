import Link from "next/link";
import { Photo } from "@/components/ui/photo";
import { SectionHeader } from "@/components/ui/section-header";
import { mobileRail } from "@/components/ui/styles";
import { dishPhoto } from "@/lib/images";
import { rupees } from "@/lib/utils/format";
import type { Order } from "@/types/api";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/** The latest delivered order from each of up to 5 restaurants. Hidden when there is none. */
export function OrderAgain({ orders }: { orders: Order[] }) {
  const seen = new Set<string>();
  const latest = orders
    .filter((o) => o.status === "DELIVERED")
    .sort((a, b) => Date.parse(b.placed_at) - Date.parse(a.placed_at))
    .filter((o) => !seen.has(o.restaurant.id) && seen.add(o.restaurant.id))
    .slice(0, 5);
  if (!latest.length) return null;

  return (
    <section>
      <SectionHeader title="Order again" description="Your last order from each place" />
      <ul className={`grid gap-4 ${mobileRail} sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5`}>
        {latest.map((o) => (
          <li key={o.id}>
            <Link
              href={`/restaurants/${o.restaurant.id}`}
              className="group flex items-center gap-3 rounded-card border-2 border-ink-900 bg-white p-3 shadow-btn transition-all hover:-translate-y-0.5 hover:bg-surface-50"
            >
              <Photo src={dishPhoto(o.items[0]?.name ?? "")} alt="" sizes="4.5rem" className="size-18 shrink-0 rounded-thumb border-2 border-ink-900" />
              <div className="min-w-0">
                <p className="truncate text-body font-bold text-ink-900 underline-offset-2 group-hover:underline">{o.restaurant.name}</p>
                <p className="truncate text-meta text-ink-600">
                  {o.items.map((i) => `${i.quantity} × ${i.name}`).join(", ")}
                </p>
                <p className="text-meta tabular-nums text-ink-600">
                  {day(o.placed_at)} · <b className="font-semibold text-ink-900">{rupees(o.total_inr)}</b>
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
