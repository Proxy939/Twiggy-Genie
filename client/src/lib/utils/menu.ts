// The backend has no dish category. Each menu is a few base dishes plus "(Regular|Large|Combo|Special)" variants,
// so the menu groups by base name, in the order the server lists them.

export const baseName = (name: string) => name.replace(/ \((Regular|Large|Combo|Special)\)$/, "");

export const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export function groupDishes<T extends { name: string }>(dishes: T[]) {
  const groups = new Map<string, { id: string; name: string; dishes: T[] }>();
  for (const d of dishes) {
    const name = baseName(d.name);
    const g = groups.get(name) ?? { id: slug(name), name, dishes: [] };
    g.dishes.push(d);
    groups.set(name, g);
  }
  return [...groups.values()];
}
