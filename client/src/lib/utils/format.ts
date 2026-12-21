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
export const DIETS = [
  ["veg", "Vegetarian"],
  ["eggetarian", "Eggetarian"],
  ["nonveg", "Non-vegetarian"],
  ["jain", "Jain"],
] as const;
export const ALLERGENS = ["dairy", "egg", "gluten", "peanut", "shellfish", "soy", "tree_nut"];
export const allergenLabel = (a: string) => a.replace("_", " ");
