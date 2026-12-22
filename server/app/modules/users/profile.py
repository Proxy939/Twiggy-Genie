"""Normalise profile values coming from any client. Unknown values are rejected, never dropped."""

import re

from app.modules.search.geo import CITY_CENTRES

ALLERGENS = ("dairy", "egg", "gluten", "peanut", "shellfish", "soy", "tree_nut")
# Decision D3: map known synonyms; anything else is an error listing the allowed values.
ALLERGEN_SYNONYMS = {
    "peanuts": ["peanut"],
    "groundnut": ["peanut"],
    "milk": ["dairy"],
    "lactose": ["dairy"],
    "eggs": ["egg"],
    "wheat": ["gluten"],
    "prawn": ["shellfish"],
    "prawns": ["shellfish"],
    "shrimp": ["shellfish"],
    "soya": ["soy"],
    "tree nut": ["tree_nut"],
    "tree_nuts": ["tree_nut"],
    "nut": ["tree_nut", "peanut"],
    "nuts": ["tree_nut", "peanut"],
}
DIET_SYNONYMS = {"non-veg": "nonveg", "non_veg": "nonveg", "vegetarian": "veg"}
DIETS = ("veg", "eggetarian", "nonveg", "jain")
_CITIES = {c.lower(): c for c in CITY_CENTRES}


def normalize_diet(value: str) -> str:
    diet = value.strip().lower()
    diet = DIET_SYNONYMS.get(diet, diet)
    if diet not in DIETS:
        raise ValueError(f"unknown diet {value!r}; allowed: {', '.join(DIETS)}")
    return diet


def normalize_allergens(values: list[str]) -> list[str]:
    out: set[str] = set()
    for value in values:
        key = value.strip().lower().replace("-", " ")
        mapped = [key] if key in ALLERGENS else ALLERGEN_SYNONYMS.get(key)
        if mapped is None:
            raise ValueError(f"unknown allergen {value!r}; allowed: {', '.join(ALLERGENS)}")
        out.update(mapped)
    return sorted(out)


def normalize_phone(value: str) -> str:
    """Indian mobile number in any common form -> +91XXXXXXXXXX."""
    match = re.fullmatch(r"(?:\+?91|0)?([6-9]\d{9})", re.sub(r"[\s-]", "", value))
    if match is None:
        raise ValueError(
            "not an Indian mobile number: use 10 digits starting with 6-9, e.g. +91 98765 43210"
        )
    return "+91" + match.group(1)


def normalize_city(value: str) -> str:
    city = _CITIES.get(value.strip().lower())
    if city is None:
        raise ValueError(f"unknown city {value!r}; allowed: {', '.join(CITY_CENTRES)}")
    return city
