"""Read-only check of the raw Twiggy dataset. Reports problems, never edits or drops records.

Usage (from server/):  python scripts/validate_dataset.py [data/raw]
Exit code is 1 when any error is found.
"""

import csv
import json
import sys
from collections import Counter
from pathlib import Path

RESTAURANT_FIELDS = {
    "id",
    "name",
    "city",
    "cuisine",
    "description",
    "lat",
    "lng",
    "rating",
    "open_hours",
    "is_open",
    "price_band",
}
DISH_FIELDS = {
    "id",
    "restaurant_id",
    "name",
    "veg_type",
    "jain_friendly",
    "spice_level",
    "allergens",
    "price",
    "prep_minutes",
    "rating",
}


def check(label: str, rows: list[dict], required: set[str], errors: list[str]) -> None:
    ids = Counter(r.get("id") for r in rows)
    errors += [f"{label}: duplicate id {i} x{n}" for i, n in ids.items() if n > 1]
    for r in rows:
        missing = [f for f in required if r.get(f) in (None, "")]
        if missing:
            errors.append(f"{label} {r.get('id')}: missing {missing}")


def validate(raw: Path) -> tuple[list[str], list[dict], list[dict]]:
    """Return (errors, restaurants, dishes) read from the JSON files; prints the summary."""
    errors: list[str] = []
    rest_json = json.loads((raw / "restaurants.json").read_text(encoding="utf-8"))
    dish_json = json.loads((raw / "dishes.json").read_text(encoding="utf-8"))
    with (raw / "restaurants.csv").open(encoding="utf-8", newline="") as f:
        rest_csv = list(csv.DictReader(f))
    with (raw / "dishes.csv").open(encoding="utf-8", newline="") as f:
        dish_csv = list(csv.DictReader(f))

    check("restaurant(json)", rest_json, RESTAURANT_FIELDS - {"is_open"}, errors)
    check("dish(json)", dish_json, DISH_FIELDS - {"allergens", "jain_friendly"}, errors)

    rest_ids = {r["id"] for r in rest_json}
    for d in dish_json:
        if d.get("restaurant_id") not in rest_ids:
            errors.append(f"dish {d.get('id')}: unknown restaurant_id {d.get('restaurant_id')}")
    per_restaurant = Counter(d.get("restaurant_id") for d in dish_json)
    for rid in rest_ids:
        if per_restaurant[rid] == 0:
            errors.append(f"restaurant {rid}: has no dishes")

    if {r["id"] for r in rest_csv} != rest_ids:
        errors.append("restaurants.csv and restaurants.json contain different ids")
    if {d["id"] for d in dish_csv} != {d["id"] for d in dish_json}:
        errors.append("dishes.csv and dishes.json contain different ids")

    print(f"restaurants: {len(rest_json)} json / {len(rest_csv)} csv")
    print(f"dishes:      {len(dish_json)} json / {len(dish_csv)} csv")
    print(f"errors:      {len(errors)}")
    for e in errors:
        print("  -", e)
    return errors, rest_json, dish_json


def main() -> int:
    errors, _, _ = validate(Path(sys.argv[1] if len(sys.argv) > 1 else "data/raw"))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
