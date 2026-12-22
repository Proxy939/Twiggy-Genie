"use client";
import { useId } from "react";
import { HomeIcon, StoreIcon } from "@/components/ui/icons";
import { card } from "@/components/ui/styles";
import { statusLabel } from "@/lib/utils/format";

// Drawn in an 800×420 box. The two ends are fixed points, not map coordinates: the server has no live position.
const W = 800;
const H = 420;
const SHOP = { x: 120, y: 280 };
const HOME = { x: 680, y: 100 };
const ROUTE = `M${SHOP.x} ${SHOP.y} C 360 ${SHOP.y}, 440 ${HOME.y}, ${HOME.x} ${HOME.y}`;
const pct = (v: number, of: number) => `${(v / of) * 100}%`;

/** Restaurant-to-home route styled by order status. No rider, no moving dot. */
export function RouteDiagram({ status, restaurant, address }: { status: string; restaurant: string; address: string }) {
  const dots = useId();
  const cancelled = status === "CANCELLED";
  const delivered = status === "DELIVERED";
  const onTheWay = !cancelled && (delivered || status === "OUT_FOR_DELIVERY");
  const preparing = !cancelled && !onTheWay;

  return (
    <figure className={`${card} overflow-hidden`}>
      <div
        role="img"
        aria-label={`Route from ${restaurant} to ${address}. Status: ${statusLabel(status)}.`}
        className="relative aspect-route bg-surface-50"
      >
        <svg viewBox={`0 0 ${W} ${H}`} aria-hidden className="absolute inset-0 size-full">
          <defs>
            <pattern id={dots} width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1.5" className="fill-line-300" />
            </pattern>
          </defs>
          <rect width={W} height={H} fill={`url(#${dots})`} />
          <path
            d={ROUTE}
            fill="none"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={onTheWay ? undefined : "14 14"}
            className={onTheWay ? "stroke-ink-900" : "stroke-line-300"}
          />
          {preparing && (
            <circle cx={SHOP.x} cy={SHOP.y} r="28" className="origin-center animate-ping fill-brand-600/30 [transform-box:fill-box]" />
          )}
          <circle cx={SHOP.x} cy={SHOP.y} r="28" className={cancelled ? "fill-ink-500" : "fill-brand-600"} />
          <StoreIcon x={SHOP.x - 12} y={SHOP.y - 12} width="24" height="24" className="text-white" />
          <circle
            cx={HOME.x}
            cy={HOME.y}
            r="28"
            strokeWidth="4"
            className={delivered ? "fill-ink-900 stroke-ink-900" : cancelled ? "fill-white stroke-ink-500" : "fill-white stroke-ink-900"}
          />
          <HomeIcon
            x={HOME.x - 12}
            y={HOME.y - 12}
            width="24"
            height="24"
            className={delivered ? "text-white" : cancelled ? "text-ink-500" : "text-ink-900"}
          />
        </svg>
        <p className="absolute max-w-2/5 text-meta" style={{ left: pct(SHOP.x - 28, W), top: pct(SHOP.y + 40, H) }}>
          <span className="block truncate font-semibold text-ink-900">{restaurant}</span>
          <span className="block text-ink-600">Restaurant</span>
        </p>
        <p className="absolute max-w-2/5 text-right text-meta" style={{ right: pct(W - HOME.x - 28, W), top: pct(HOME.y + 40, H) }}>
          <span className="block font-semibold text-ink-900">Home</span>
          <span className="block truncate text-ink-600">{address}</span>
        </p>
      </div>
      <figcaption className="border-t border-line-200 px-5 py-3 text-meta text-ink-600">Route diagram. Live location isn&apos;t available.</figcaption>
    </figure>
  );
}
