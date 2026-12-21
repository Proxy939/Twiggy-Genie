export const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export const STATUS_LABEL: Record<string, string> = {
  PLACED: "Placed",
  ACCEPTED: "Accepted by the restaurant",
  PREPARING: "Being prepared",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};
export const statusLabel = (s: string) => STATUS_LABEL[s] ?? s;
export const isFinal = (s: string) => s === "DELIVERED" || s === "CANCELLED";

export const CITIES = ["Bengaluru", "Chennai", "Delhi", "Hyderabad", "Mumbai", "Pune"];
export const CUISINES = [
  "Biryani",
  "Chinese",
  "Desserts",
  "Healthy",
  "North Indian",
  "Seafood",
  "South Indian",
  "Street Food",
] as const;
export const DIETS = [
  ["veg", "Vegetarian"],
  ["eggetarian", "Eggetarian"],
  ["nonveg", "Non-vegetarian"],
  ["jain", "Jain"],
] as const;
export const dietLabel = (d: string) => DIETS.find(([v]) => v === d)?.[1] ?? d;
export const ALLERGENS = ["dairy", "egg", "gluten", "peanut", "shellfish", "soy", "tree_nut"];
export const allergenLabel = (a: string) => {
  const s = a.replace("_", " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
};
export const priceBand = (n: number) => "₹".repeat(Math.max(1, Math.min(4, n)));
