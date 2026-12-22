import type { Order } from "@/types/api";

// Demo tracking helpers. The server has no live position: the car's place on a pre-made route comes
// from the order status and its timeline times.

export type Coord = [number, number]; // [lng, lat]

/** Stable number from an order id (UUID). */
export const hashId = (id: string) => parseInt(id.replace(/-/g, "").slice(0, 8), 16) || 0;

/** The same list item for the same order, every time. */
export const pick = <T>(id: string, list: T[]) => list[hashId(id) % list.length];

export const PARTNERS = [
  "Ravi Kumar",
  "Priya Sharma",
  "Arjun Nair",
  "Imran Shaikh",
  "Lakshmi Iyer",
  "Suresh Patil",
  "Manpreet Singh",
  "Ananya Das",
];
/** Made-up demo partner name. Divided by 7 so it doesn't move in step with the route pick. */
export const partnerName = (id: string) => PARTNERS[Math.floor(hashId(id) / 7) % PARTNERS.length];

const stepAt = (o: Order, status: string) => {
  const at = o.timeline.find((s) => s.status === status)?.at;
  return at ? Date.parse(at) : NaN;
};

/** Share of the route covered, 0..1. Stops at 0.98 until the server says DELIVERED. */
export function progress(o: Order, nowMs: number) {
  if (o.status === "DELIVERED") return 1;
  if (o.status !== "OUT_FOR_DELIVERY") return 0;
  const out = stepAt(o, "OUT_FOR_DELIVERY");
  const done = stepAt(o, "DELIVERED");
  if (!(done > out)) return 0;
  return Math.min(0.98, Math.max(0, (nowMs - out) / (done - out)));
}

/** The point `frac` of the way along the line, by distance (flat lng/lat is fine for a few km). */
export function pointAlong(coords: Coord[], frac: number): Coord {
  if (coords.length < 2 || frac <= 0) return coords[0];
  const lens = coords.slice(1).map((c, i) => Math.hypot(c[0] - coords[i][0], c[1] - coords[i][1]));
  let left = Math.min(1, frac) * lens.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lens.length; i++) {
    if (left <= lens[i] && lens[i] > 0) {
      const t = left / lens[i];
      const [a, b] = [coords[i], coords[i + 1]];
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }
    left -= lens[i];
  }
  return coords[coords.length - 1];
}

/** Expected delivery time to 5 minutes later, as Date objects; null when unknown. */
export function arrivalWindow(o: Order): [Date, Date] | null {
  const at = stepAt(o, "DELIVERED");
  return Number.isFinite(at) ? [new Date(at), new Date(at + 5 * 60_000)] : null;
}
