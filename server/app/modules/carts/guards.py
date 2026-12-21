"""Guardrails as pure functions. They run on add, quantity update, preview and again on place."""

from datetime import UTC, datetime, time, timedelta, timezone

from app.core.config import settings
from app.core.exceptions import RuleError

IST = timezone(timedelta(hours=5, minutes=30))  # India has no DST, so a fixed offset is exact
MAX_QUANTITY = 50

DIET_ALLOWS = {
    "veg": {"veg"},
    "jain": {"veg"},  # and jain_friendly, checked below
    "eggetarian": {"veg", "egg"},
    "nonveg": {"veg", "egg", "nonveg"},
}


def dish_block(dish, profile) -> tuple[str, str] | None:
    """(code, reason) when this profile must not order the dish, else None.

    The allergen check is independent of diet: an eggetarian with an egg allergy is blocked.
    """
    hit = sorted(set(dish.allergens) & set(profile.allergens))
    if hit:
        return "E_ALLERGEN", f"{dish.name} contains {', '.join(hit)}, which you are allergic to."
    if dish.veg_type not in DIET_ALLOWS[profile.diet]:
        return "E_DIET", f"{dish.name} is {dish.veg_type}, which a {profile.diet} diet excludes."
    if profile.diet == "jain" and not dish.jain_friendly:
        return "E_DIET", f"{dish.name} is not Jain-friendly."
    return None


def check_dish(dish, profile) -> None:
    block = dish_block(dish, profile)
    if block:
        raise RuleError(block[1], block[0], {"dish_id": dish.id})


def within_hours(open_hours: str, now: datetime) -> bool:
    """'HH:MM-HH:MM' in IST; a closing time before the opening time wraps past midnight."""
    start, end = (time.fromisoformat(part) for part in open_hours.split("-"))
    t = now.astimezone(IST).time()
    return start <= t < end if start <= end else t >= start or t < end


def is_open_now(restaurant, now: datetime | None = None) -> bool:
    # Decision D1: is_open is the hard gate; open_hours only when ENFORCE_OPEN_HOURS is on.
    if not restaurant.is_open:
        return False
    return not settings.enforce_open_hours or within_hours(
        restaurant.open_hours, now or datetime.now(UTC)
    )


def check_open(restaurant, now: datetime | None = None) -> None:
    if not is_open_now(restaurant, now):
        raise RuleError(
            f"{restaurant.name} is closed and is not taking orders.",
            "E_RESTAURANT_CLOSED",
            {"restaurant_id": restaurant.id, "open_hours": restaurant.open_hours},
        )


def check_city(restaurant, profile) -> None:
    if restaurant.city != profile.city:
        raise RuleError(
            f"{restaurant.name} is in {restaurant.city} and does not deliver to {profile.city}.",
            "E_OUT_OF_CITY",
            {"restaurant_id": restaurant.id, "restaurant_city": restaurant.city},
        )


def check_quantity(quantity: int) -> None:
    if not 1 <= quantity <= MAX_QUANTITY:
        raise RuleError(
            f"Quantity must be between 1 and {MAX_QUANTITY}.",
            "E_VALIDATION",
            {"quantity": quantity},
        )
