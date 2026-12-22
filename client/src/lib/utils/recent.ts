import type { RestaurantLike } from "./format";

// Restaurants the user opened, newest first, kept in this browser only.
const KEY = "twiggy.recent";
const MAX = 8;

export function readRecent(): RestaurantLike[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((r) => typeof r?.id === "string" && typeof r?.name === "string") : [];
  } catch {
    return [];
  }
}

/** On sign-out, so the next account on this browser starts without them. */
export const clearRecent = () => localStorage.removeItem(KEY);

/** Saves the card fields only (no matching dishes); open status is as of this visit. */
export function pushRecent(r: RestaurantLike) {
  const { id, name, cuisine, rating, price_band, is_open, open_hours, distance_km, min_eta_minutes } = r;
  const entry: RestaurantLike = { id, name, cuisine, rating, price_band, is_open, open_hours, distance_km, min_eta_minutes };
  const list = [entry, ...readRecent().filter((x) => x.id !== id)].slice(0, MAX);
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // storage full or blocked: the rail just stays as it was
  }
}
