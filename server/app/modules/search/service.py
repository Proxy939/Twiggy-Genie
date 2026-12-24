"""Restaurant search and menus. Filtering, ETA and sorting run in SQL; every list is bounded."""

import logging
import uuid
from datetime import UTC, datetime

import httpx
from sqlalchemy import and_, case, false, func, not_, null, or_, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.providers import sarvam
from app.core.config import settings
from app.core.exceptions import AppError, NotFoundError, RuleError
from app.db.models import Dish, Order, OrderItem, Restaurant
from app.modules.carts.guards import DIET_ALLOWS, IST, dish_block, is_open_now
from app.modules.search import ranker
from app.modules.search.geo import (
    eta_minutes,
    sql_distance_km,
    sql_eta_minutes,
    user_location,
)
from app.modules.users.profile import normalize_city
from app.modules.users.service import get_profile
from app.schemas.catalog import (
    DishOut,
    MenuDish,
    MenuOut,
    Recommendation,
    RestaurantOut,
    RestaurantRef,
    SearchOut,
    SearchResult,
)

log = logging.getLogger(__name__)
MAX_LIMIT = 20
MAX_QUERY = 100  # same cap as the REST route; bounds SQL predicates and paid embedding calls
DISHES_PER_RESTAURANT = 5

# Time-of-day ranking (bonus): dish-name keywords that suit each IST meal slot.
MEAL_SLOTS = (  # (first IST hour, slot, keywords), in hour order
    (0, "late_night", ("Biryani", "Roll", "Noodles", "Fried Rice", "Brownie", "Manchurian")),
    (5, "breakfast", ("Dosa", "Idli", "Vada", "Upma", "Paratha")),
    (11, "lunch", ("Thali", "Biryani", "Rice", "Dal", "Khichdi", "Salad", "Chole", "Chaat")),
    (16, "dinner", ("Butter", "Paneer", "Rogan", "Biryani", "Chicken", "Noodles", "Pav Bhaji")),
    (23, "late_night", ("Biryani", "Roll", "Noodles", "Fried Rice", "Brownie", "Manchurian")),
)

# Used only when ENFORCE_OPEN_HOURS is on (decision D1); mirrors guards.within_hours.
_HOURS_OK = text(
    "CASE WHEN split_part(restaurants.open_hours, '-', 1)::time"
    " <= split_part(restaurants.open_hours, '-', 2)::time"
    " THEN CAST(:t AS time) >= split_part(restaurants.open_hours, '-', 1)::time"
    " AND CAST(:t AS time) < split_part(restaurants.open_hours, '-', 2)::time"
    " ELSE CAST(:t AS time) >= split_part(restaurants.open_hours, '-', 1)::time"
    " OR CAST(:t AS time) < split_part(restaurants.open_hours, '-', 2)::time END"
)


# Query words that say nothing about the dish; dropped before matching.
FILLER = frozenset(
    "food foods meal meals lunch dinner breakfast snack snacks something some order me i want"
    " a an the from for please get like would to eat any and or with"
    " best top good nice tasty near nearby around here".split()
)
# Diet words map to the diet filter instead of being matched as text.
DIET_WORDS = {
    "veg": Dish.veg_type == "veg",
    "vegetarian": Dish.veg_type == "veg",
    "jain": Dish.jain_friendly,
    "nonveg": Dish.veg_type == "nonveg",
    "non-veg": Dish.veg_type == "nonveg",
}


def query_words(query: str) -> tuple[list[str], list[str]]:
    """(text words, diet words). Simple plurals lose their trailing s: biryanis -> biryani."""
    words, diets = [], []
    for raw in query.lower().split():
        word = raw.strip(".,!?;:'\"()")
        if word in DIET_WORDS:
            diets.append(word)
        elif word and word not in FILLER:
            plural = len(word) > 3 and word.endswith("s") and not word.endswith("ss")
            words.append(word[:-1] if plural else word)
    return words, diets


def meal_slot(now: datetime) -> tuple[str, tuple[str, ...]]:
    hour = now.astimezone(IST).hour
    return next((slot, words) for start, slot, words in reversed(MEAL_SLOTS) if hour >= start)


def _city(value: str) -> str:
    try:
        return normalize_city(value)
    except ValueError as exc:
        raise RuleError(str(exc), "E_VALIDATION", {"field": "city"}) from None


async def search_restaurants(
    session: AsyncSession,
    user_id: uuid.UUID,
    *,
    query: str | None = None,
    city: str | None = None,
    cuisine: str | None = None,
    max_price: int | None = None,
    min_rating: float | None = None,
    max_eta_minutes: int | None = None,
    min_spice: int | None = None,
    veg_only: bool = False,
    open_only: bool = True,
    limit: int = 8,
    now: datetime | None = None,
    recommend: bool = False,
) -> SearchOut:
    """Restaurants in the user's city with up to 5 matching dishes each. Dishes that break the
    user's diet or contain their allergens are never returned. recommend=True also builds the
    ranked shortlist (top_pick, alternatives) that Genie and MCP show."""
    if query and len(query.strip()) > MAX_QUERY:
        raise RuleError(
            f"The query is too long ({MAX_QUERY} characters max).",
            "E_VALIDATION",
            {"field": "query"},
        )
    profile = await get_profile(session, user_id)
    now = now or datetime.now(UTC)
    city = _city(city) if city else profile.city
    here = user_location(profile)  # orders are always delivered to the user, whatever `city`
    limit = max(1, min(limit, MAX_LIMIT))
    query = (query or "").strip() or None

    distance = sql_distance_km(Restaurant.lat, Restaurant.lng, here)
    eta = sql_eta_minutes(Dish.prep_minutes, distance)
    conds = [
        Restaurant.city == city,
        Dish.veg_type.in_(DIET_ALLOWS[profile.diet]),
        not_(Dish.allergens.overlap(profile.allergens)),
    ]
    if profile.diet == "jain":
        conds.append(Dish.jain_friendly)
    if veg_only:
        conds.append(Dish.veg_type == "veg")
    if open_only:
        conds.append(Restaurant.is_open)
        if settings.enforce_open_hours:
            conds.append(_HOURS_OK.bindparams(t=now.astimezone(IST).time()))
    if cuisine:
        conds.append(Restaurant.cuisine.icontains(cuisine.strip(), autoescape=True))
    if max_price is not None:
        conds.append(Dish.price_inr <= max_price)
    if min_rating is not None:
        conds.append(Restaurant.rating >= min_rating)
    if min_spice is not None:
        conds.append(Dish.spice_level >= min_spice)
    if max_eta_minutes is not None:
        conds.append(eta <= max_eta_minutes)
    name_hit = false()
    words, diets = query_words(query or "")
    conds.extend(DIET_WORDS[d] for d in diets)
    hard, terms = list(conds), words  # recommendations retrieve by words themselves
    if words:
        name_hit = Restaurant.name.icontains(" ".join(words), autoescape=True)
        conds.extend(  # every word must hit the restaurant name, its cuisine or the dish name
            or_(
                Restaurant.name.icontains(w, autoescape=True),
                Restaurant.cuisine.icontains(w, autoescape=True),
                Dish.name.icontains(w, autoescape=True),
            )
            for w in words
        )

    slot, words = meal_slot(now) if settings.time_of_day_ranking else (None, ())
    slot_hit = or_(*(Dish.name.icontains(w) for w in words)) if words else false()

    dishes = (
        select(
            Dish.id.label("dish_id"),
            Restaurant.id.label("rid"),
            Restaurant.rating.label("r_rating"),
            eta.label("eta"),
            distance.label("distance_km"),
            case((name_hit, 1), else_=0).label("name_hit"),
            func.max(case((slot_hit, 1), else_=0)).over(partition_by=Restaurant.id).label("r_slot"),
            func.min(eta).over(partition_by=Restaurant.id).label("r_min_eta"),
            func.row_number()
            .over(
                partition_by=Restaurant.id,
                order_by=[case((slot_hit, 0), else_=1), Dish.rating.desc(), eta, Dish.id],
            )
            .label("rn"),
        )
        .join(Restaurant, Restaurant.id == Dish.restaurant_id)
        .where(*conds)
        .subquery()
    )
    # Ranking: name match, then time-of-day fit, then rating, then distance. Deterministic.
    ranked = select(
        dishes,
        func.dense_rank()
        .over(
            order_by=[
                dishes.c.name_hit.desc(),
                dishes.c.r_slot.desc(),
                dishes.c.r_rating.desc(),
                dishes.c.distance_km,
                dishes.c.rid,
            ]
        )
        .label("r_rank"),
    ).subquery()
    rows = await session.execute(
        select(Dish, Restaurant, ranked.c.eta, ranked.c.distance_km, ranked.c.r_min_eta)
        .join(ranked, ranked.c.dish_id == Dish.id)
        .join(Restaurant, Restaurant.id == ranked.c.rid)
        .where(and_(ranked.c.rn <= DISHES_PER_RESTAURANT, ranked.c.r_rank <= limit))
        .order_by(ranked.c.r_rank, ranked.c.rn)
    )

    results: dict[str, SearchResult] = {}
    for dish, restaurant, dish_eta, distance_km, min_eta in rows:
        if restaurant.id not in results:
            results[restaurant.id] = SearchResult(
                **RestaurantOut.model_validate(restaurant).model_dump(),
                distance_km=round(distance_km, 2),
                min_eta_minutes=min_eta,
                matching_dishes=[],
            )
        results[restaurant.id].matching_dishes.append(
            DishOut(**_dish_fields(dish), eta_minutes=dish_eta)
        )

    out = SearchOut(
        results=list(results.values()),
        filters_applied={
            "city": city,
            "diet": profile.diet,
            "excluded_allergens": profile.allergens,
            **{
                k: v
                for k, v in {
                    "query": query,
                    "cuisine": cuisine,
                    "max_price": max_price,
                    "min_rating": min_rating,
                    "max_eta_minutes": max_eta_minutes,
                    "min_spice": min_spice,
                    "veg_only": veg_only or None,
                    "open_only": open_only,
                }.items()
                if v is not None
            },
        },
        time_of_day=slot,
    )
    if recommend:
        out.top_pick, out.alternatives = await _recommend(
            session, user_id, profile, hard, eta, terms, query, bool(out.results)
        )
    if not out.results:
        out.message = "No matches. Try widening the filters."
        if query:  # never invent a restaurant: offer the closest real names instead
            similarity = func.similarity(Restaurant.name, query)
            near = await session.scalars(
                select(Restaurant)
                .where(similarity > 0.2)
                .order_by(
                    (Restaurant.city == profile.city).desc(), similarity.desc(), Restaurant.id
                )
                .limit(3)
            )
            out.did_you_mean = [
                RestaurantRef(id=r.id, name=r.name, city=r.city, is_open=is_open_now(r, now))
                for r in near
            ]
    return out


def _dish_fields(dish: Dish) -> dict:
    return {k: getattr(dish, k) for k in DishOut.model_fields if k != "eta_minutes"}


async def query_vector(query: str) -> list[float] | None:
    """Query embedding, or None (keyword-only ranking) when Sarvam is missing or failing."""
    try:
        vectors, _ = await sarvam.embed([f"task: search result | query: {query}"])
    except (AppError, httpx.HTTPError) as exc:
        code = exc.code if isinstance(exc, AppError) else type(exc).__name__
        log.warning("semantic search unavailable (%s); ranking keyword-only", code)
        return None
    return vectors[0]


async def _recommend(
    session: AsyncSession, user_id: uuid.UUID, profile, hard: list, eta, terms, query, found
) -> tuple[Recommendation | None, list[Recommendation]]:
    """Ranked, diversified shortlist from every dish that passes the hard filters."""
    rows = (
        await session.execute(
            select(Dish, Restaurant, eta.label("eta"), Dish.embedding if terms else null())
            .join(Restaurant, Restaurant.id == Dish.restaurant_id)
            .where(*hard)
        )
    ).all()
    cands = [
        ranker.Candidate(
            dish_id=d.id,
            name=d.name,
            restaurant_id=r.id,
            restaurant_name=r.name,
            cuisine=r.cuisine,
            price=d.price_inr,
            spice=d.spice_level,
            dish_rating=d.rating,
            restaurant_rating=r.rating,
            eta=int(dish_eta),
            vec=vec,
        )
        for d, r, dish_eta, vec in rows
    ]
    # Partial matches are fine ("chicken biryani" -> Butter Chicken where no biryani exists), but a
    # query whose words name no dish (a misspelt restaurant) gets did_you_mean, not a shortlist.
    if not found and not any(w in c.name.lower() for c in cands for w in terms):
        return None, []
    past = await session.execute(
        select(OrderItem.dish_id, Order.restaurant_id, Restaurant.cuisine)
        .join(Order, Order.id == OrderItem.order_id)
        .join(Restaurant, Restaurant.id == Order.restaurant_id)
        .where(Order.user_id == user_id, Order.cancelled_at.is_(None))
        .order_by(Order.placed_at.desc())
        .limit(50)
    )
    taste = ranker.Taste()
    for dish_id, restaurant_id, cuisine in past:
        taste.dish_ids.add(dish_id)
        taste.restaurant_ids.add(restaurant_id)
        taste.cuisines.add(cuisine)
    # Only call Sarvam when the query has words and the catalogue has vectors to compare.
    qvec = await query_vector(query) if terms and any(c.vec for c in cands) else None
    by_id = {d.id: (d, r) for d, r, _, _ in rows}
    picks = [
        Recommendation(
            **_dish_fields(by_id[c.dish_id][0]),
            eta_minutes=c.eta,
            restaurant_id=c.restaurant_id,
            restaurant_name=c.restaurant_name,
            cuisine=c.cuisine,
            restaurant_rating=c.restaurant_rating,
            reason=why,
        )
        for c, why in ranker.recommend(cands, terms, qvec, profile.default_budget_inr, taste)
    ]
    return (picks[0] if picks else None), picks[1:]


async def get_menu(session: AsyncSession, user_id: uuid.UUID, restaurant_id: str) -> MenuOut:
    """All 25 dishes, each marked allowed or blocked for this user with the reason. Closed
    restaurants can be browsed; ordering is what the guards block."""
    restaurant = await session.get(Restaurant, restaurant_id.strip().upper())
    if restaurant is None:
        raise NotFoundError(f"Restaurant {restaurant_id} not found.", "E_RESTAURANT_NOT_FOUND")
    profile = await get_profile(session, user_id)
    here, there = user_location(profile), (restaurant.lat, restaurant.lng)
    dishes = await session.scalars(
        select(Dish).where(Dish.restaurant_id == restaurant.id).order_by(Dish.id)
    )
    menu = []
    for dish in dishes:
        block = dish_block(dish, profile)
        menu.append(
            MenuDish(
                **_dish_fields(dish),
                eta_minutes=eta_minutes(dish.prep_minutes, there, here),
                allowed_for_you=block is None,
                block_code=block and block[0],
                reason=block and block[1],
            )
        )
    return MenuOut(restaurant=RestaurantOut.model_validate(restaurant), dishes=menu)
