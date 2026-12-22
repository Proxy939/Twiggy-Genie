// Pexels food photos in public/food/<key>.jpg (credits in docs/design-reference/image-credits.md).
// One photo per base dish; restaurant photos reuse their cuisine's dish photos (plus one landscape crop for a cover).

/** First match wins, so specific patterns come before general ones (salad before paneer, veg biryani before biryani). */
export const DISH_PHOTOS: [RegExp, string][] = [
  [/dosa/i, "dosa"],
  [/idli/i, "idli"],
  [/medu vada/i, "medu-vada"],
  [/upma/i, "upma"],
  [/lemon rice/i, "lemon-rice"],
  [/chettinad/i, "chettinad-chicken"],
  [/chilli paneer/i, "chilli-paneer"],
  [/fried rice/i, "fried-rice"],
  [/kung pao/i, "kung-pao"],
  [/noodles/i, "hakka-noodles"],
  [/manchurian/i, "manchurian"],
  [/mutton biryani/i, "mutton-biryani"],
  [/(veg|paneer)\b.*biryani/i, "veg-biryani"],
  [/biryani/i, "chicken-biryani"],
  [/pani puri/i, "pani-puri"],
  [/bhel/i, "bhel-puri"],
  [/roll/i, "kathi-roll"],
  [/pav bhaji/i, "pav-bhaji"],
  [/vada pav|dabeli/i, "vada-pav"],
  [/chicken bowl/i, "chicken-bowl"],
  [/khichdi/i, "khichdi"],
  [/sprouts/i, "sprouts"],
  [/salad/i, "salad"],
  [/brownie/i, "brownie"],
  // shortcut: no usable rasmalai photo on Pexels, so it shares the milk-dessert photo; replace when one is found.
  [/custard|rasmalai/i, "custard"],
  [/gulab jamun/i, "gulab-jamun"],
  [/chikki/i, "chikki"],
  [/paratha/i, "aloo-paratha"],
  [/butter chicken/i, "butter-chicken"],
  [/chole|bhature/i, "chole-bhature"],
  [/dal makhani/i, "dal-makhani"],
  [/jeera rice/i, "jeera-rice"],
  [/paneer/i, "paneer-curry"],
  [/rogan josh/i, "rogan-josh"],
  [/crab/i, "crab"],
  [/fish/i, "fish-fry"],
  [/prawn/i, "prawn-curry"],
  [/thali/i, "thali"],
];

export const CUISINE_PHOTOS: Record<string, string[]> = {
  "South Indian": ["dosa", "idli", "medu-vada", "upma", "lemon-rice", "chettinad-chicken"],
  Chinese: ["chilli-paneer", "fried-rice", "kung-pao", "hakka-noodles", "manchurian"],
  Biryani: ["chicken-biryani", "veg-biryani", "mutton-biryani"],
  "Street Food": ["pani-puri", "bhel-puri", "kathi-roll", "pav-bhaji", "vada-pav"],
  Healthy: ["chicken-bowl", "khichdi", "salad", "sprouts"],
  Desserts: ["brownie", "custard", "gulab-jamun", "chikki"],
  "North Indian": ["aloo-paratha", "butter-chicken", "chole-bhature", "dal-makhani", "jeera-rice", "paneer-curry", "rogan-josh"],
  Seafood: ["crab", "fish-fry", "prawn-curry", "thali"],
};

const FALLBACK = "thali";
const path = (key: string) => `/food/${key}.jpg`;

export const cuisinePhoto = (cuisine: string) => path(CUISINE_PHOTOS[cuisine]?.[0] ?? FALLBACK);

export function dishPhoto(name: string, cuisine?: string) {
  const key = DISH_PHOTOS.find(([re]) => re.test(name))?.[1];
  return key ? path(key) : cuisine ? cuisinePhoto(cuisine) : path(FALLBACK);
}

// Landscape photos only (width/height >= 1.3): the menu cover is a ~5:1 band, where portrait photos crop to texture.
const COVERS: Record<string, string[]> = {
  "South Indian": ["dosa", "medu-vada", "upma", "chettinad-chicken"],
  Chinese: ["fried-rice", "kung-pao", "hakka-noodles", "manchurian"],
  Biryani: ["veg-biryani", "mutton-biryani"],
  "Street Food": ["pav-bhaji-wide"],
  Healthy: ["chicken-bowl", "sprouts"],
  Desserts: ["gulab-jamun"],
  "North Indian": ["dal-makhani", "paneer-curry"],
  Seafood: ["crab", "fish-fry", "prawn-curry"],
};

/**
 * Picks by the id's number with Fibonacci hashing.
 * Plain modulo failed because one city's ids step by 6 and its same-cuisine ids by 24, so they all got the same photo.
 */
const hashIndex = (id: string, length: number) => Math.floor(((Number(id.replace(/\D/g, "") || 0) * 0.6180339887) % 1) * length);

/**
 * Card photo. Skips the cuisine's first photo (the cuisine tile's), and steps past photos in `used`
 * so neighbours in one grid differ while the cuisine has unused photos left.
 */
export function restaurantPhoto(id: string, cuisine: string, used?: Set<string>) {
  const list = CUISINE_PHOTOS[cuisine]?.slice(1);
  if (!list?.length) return path(FALLBACK);
  const start = hashIndex(id, list.length);
  for (let k = 0; k < list.length; k++) {
    const src = path(list[(start + k) % list.length]);
    if (!used?.has(src)) return src;
  }
  return path(list[start]);
}

/** Menu cover: the card photo when it is landscape, so the restaurant looks the same; otherwise a landscape one. */
export function restaurantCover(id: string, cuisine: string) {
  const list = COVERS[cuisine];
  if (!list) return path(FALLBACK);
  const card = restaurantPhoto(id, cuisine);
  return list.some((k) => path(k) === card) ? card : path(list[hashIndex(id, list.length)]);
}
