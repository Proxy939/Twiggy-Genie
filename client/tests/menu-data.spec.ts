import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { CUISINE_PHOTOS, cuisinePhoto, DISH_PHOTOS, dishPhoto, restaurantCover, restaurantPhoto } from "../src/lib/images";
import { etaText, kmText } from "../src/lib/utils/format";
import { baseName, groupDishes, slug } from "../src/lib/utils/menu";

// No browser: checks that every real dish and restaurant gets a photo that exists in public/food.
const RAW = join(__dirname, "..", "..", "server", "data", "raw");
const PUBLIC = join(__dirname, "..", "public");

/** Rows of a simple CSV; quoted fields may hold commas. */
function rows(file: string) {
  const [head, ...lines] = readFileSync(join(RAW, file), "utf8").trim().split(/\r?\n/);
  const cols = head.split(",");
  return lines.map((line) => {
    const cells = line.match(/("([^"]|"")*"|[^,]*)(,|$)/g)!.map((c) => c.replace(/,$/, "").replace(/^"|"$/g, ""));
    return Object.fromEntries(cols.map((c, i) => [c, cells[i]]));
  });
}

const exists = (src: string) => existsSync(join(PUBLIC, src));

test("every dish maps to its own existing photo", () => {
  const names = [...new Set(rows("dishes.csv").map((d) => d.name))];
  expect(names.length).toBeGreaterThan(100);
  for (const name of names) {
    expect(DISH_PHOTOS.some(([re]) => re.test(name)), `no pattern for ${name}`).toBe(true);
    expect(exists(dishPhoto(name)), `${name} → ${dishPhoto(name)}`).toBe(true);
  }
  // Spot checks on the specific-before-general order.
  expect(dishPhoto("Paneer Tikka Salad")).toBe("/food/salad.jpg");
  expect(dishPhoto("Paneer Biryani (Large)")).toBe("/food/veg-biryani.jpg");
  expect(dishPhoto("Egg Biryani")).toBe("/food/chicken-biryani.jpg");
  expect(dishPhoto("Kadai Paneer")).toBe("/food/paneer-curry.jpg");
  expect(dishPhoto("Dabeli (Combo)")).toBe("/food/vada-pav.jpg");
});

test("ETA and distance text hide bad values", () => {
  expect(etaText(29.6)).toBe("30 min");
  expect(etaText(180)).toBe("180 min");
  for (const bad of [undefined, null, 0, -5, 181, 23704, NaN, Infinity]) expect(etaText(bad), String(bad)).toBeNull();
  expect(kmText(2.06)).toBe("2.1 km");
  expect(kmText(undefined)).toBeNull();
});

test("menus group into 4-8 base dishes", () => {
  expect(baseName("Veg Thali (Coastal) (Combo)")).toBe("Veg Thali (Coastal)");
  expect(baseName("Veg Thali (Coastal)")).toBe("Veg Thali (Coastal)");
  expect(slug("Veg Thali (Coastal)")).toBe("veg-thali-coastal");
  const byRestaurant = new Map<string, { name: string }[]>();
  for (const d of rows("dishes.csv")) byRestaurant.set(d.restaurant_id, [...(byRestaurant.get(d.restaurant_id) ?? []), { name: d.name }]);
  expect(byRestaurant.size).toBe(120);
  for (const [id, dishes] of byRestaurant) {
    const n = groupDishes(dishes).length;
    expect(n >= 4 && n <= 8, `${id} has ${n} groups`).toBe(true);
  }
});

test("every restaurant gets an existing cover", () => {
  const restaurants = rows("restaurants.csv");
  expect(restaurants.length).toBe(120);
  for (const r of restaurants) {
    expect(CUISINE_PHOTOS[r.cuisine], `no covers for ${r.cuisine}`).toBeTruthy();
    expect(exists(restaurantPhoto(r.id, r.cuisine)), r.id).toBe(true);
    expect(exists(restaurantCover(r.id, r.cuisine)), `cover ${r.id}`).toBe(true);
    expect(restaurantPhoto(r.id, r.cuisine), `tile photo reused by ${r.id}`).not.toBe(cuisinePhoto(r.cuisine));
  }
  for (const keys of Object.values(CUISINE_PHOTOS)) for (const k of keys) expect(exists(`/food/${k}.jpg`), k).toBe(true);
  // A grid steps past photos it already used: two South Indian cards differ even when their ids hash alike.
  const used = new Set([restaurantPhoto("1", "South Indian")]);
  expect(restaurantPhoto("85", "South Indian", used)).not.toBe(restaurantPhoto("1", "South Indian"));
});
