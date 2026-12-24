"""The caller's active cart. Every query is scoped by user_id; no input ever names a cart."""

import hashlib
import uuid
from dataclasses import dataclass

from sqlalchemy import delete, exists, func, select, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import NotFoundError, RuleError
from app.db.models import Cart, CartItem, Dish, Restaurant, UserProfile
from app.modules.carts.guards import (
    check_city,
    check_dish,
    check_open,
    check_quantity,
    is_open_now,
)
from app.modules.search.geo import eta_minutes, user_location
from app.modules.users.service import get_profile
from app.schemas.carts import CartItemOut, CartOut, CartRestaurant, Notice


@dataclass
class CartState:
    cart: Cart | None
    restaurant: Restaurant | None
    lines: list[tuple[CartItem, Dish]]
    profile: UserProfile

    @property
    def total(self) -> int:
        return sum(item.quantity * dish.price_inr for item, dish in self.lines)

    @property
    def max_prep(self) -> int:
        return max(dish.prep_minutes for _, dish in self.lines)

    @property
    def eta(self) -> int | None:
        if not self.lines:
            return None
        where = (self.restaurant.lat, self.restaurant.lng)
        return eta_minutes(self.max_prep, where, user_location(self.profile))

    @property
    def hash(self) -> str:
        # Prices are in the hash, so a price change between preview and place is caught too.
        key = "|".join(f"{d.id}:{i.quantity}:{d.price_inr}" for i, d in self.lines)
        return hashlib.sha256(key.encode()).hexdigest()


async def _active_cart(session: AsyncSession, user_id: uuid.UUID, create: bool) -> Cart | None:
    if create:
        # The partial unique index makes concurrent creates collapse into one cart.
        await session.execute(
            insert(Cart)
            .values(user_id=user_id)
            .on_conflict_do_nothing(
                index_elements=["user_id"], index_where=text("status = 'active'")
            )
        )
    return await session.scalar(
        select(Cart).where(Cart.user_id == user_id, Cart.status == "active").with_for_update()
    )


async def load_cart(session: AsyncSession, user_id: uuid.UUID) -> CartState:
    """The active cart with its dishes, locked for the rest of the transaction."""
    profile = await get_profile(session, user_id)
    cart = await _active_cart(session, user_id, create=False)
    return await cart_state(session, cart, profile)


async def cart_state(session: AsyncSession, cart: Cart | None, profile: UserProfile) -> CartState:
    """A cart's dishes and restaurant; `profile` is the owner's (city, budget, ETA)."""
    lines, restaurant = [], None
    if cart is not None:
        rows = await session.execute(
            select(CartItem, Dish)
            .join(Dish, Dish.id == CartItem.dish_id)
            .where(CartItem.cart_id == cart.id)
            .order_by(Dish.id)
        )
        lines = [tuple(row) for row in rows]
        if lines:
            restaurant = await session.get(Restaurant, cart.restaurant_id)
    return CartState(cart, restaurant, lines, profile)


async def check_lines(session: AsyncSession, state: CartState) -> None:
    """Re-run every guard. Each item is checked against the profile of whoever added it."""
    check_open(state.restaurant)
    check_city(state.restaurant, state.profile)
    adders = {item.added_by_user_id for item, _ in state.lines}
    profiles = {
        p.user_id: p
        for p in await session.scalars(select(UserProfile).where(UserProfile.user_id.in_(adders)))
    }
    for item, dish in state.lines:
        check_quantity(item.quantity)
        check_dish(dish, profiles[item.added_by_user_id])


def warnings(total: int, profile: UserProfile) -> list[Notice]:
    out = []
    budget = profile.default_budget_inr
    if budget is not None and total > budget:
        out.append(Notice(code="E_BUDGET_WARNING", message=f"Above your budget of ₹{budget}."))
    if total > settings.high_value_threshold_inr:
        limit = settings.high_value_threshold_inr
        out.append(
            Notice(code="E_ABOVE_2000", message=f"Above ₹{limit}: ask the user again to confirm.")
        )
    return out


def restaurant_out(restaurant: Restaurant) -> CartRestaurant:
    return CartRestaurant(id=restaurant.id, name=restaurant.name, is_open=is_open_now(restaurant))


def items_out(state: CartState) -> list[CartItemOut]:
    return [
        CartItemOut(
            dish_id=dish.id,
            name=dish.name,
            quantity=item.quantity,
            unit_price_inr=dish.price_inr,
            line_total_inr=item.quantity * dish.price_inr,
            veg_type=dish.veg_type,
            spice_level=dish.spice_level,
            allergens=dish.allergens,
        )
        for item, dish in state.lines
    ]


def cart_out(state: CartState) -> CartOut:
    if not state.lines:
        return CartOut(
            restaurant=None,
            items=[],
            total_inr=0,
            eta_minutes=None,
            warnings=[],
            requires_reconfirmation=False,
        )
    budget = state.profile.default_budget_inr
    over_budget = budget is not None and state.total > budget
    return CartOut(
        restaurant=restaurant_out(state.restaurant),
        items=items_out(state),
        total_inr=state.total,
        eta_minutes=state.eta,
        warnings=warnings(state.total, state.profile),
        requires_reconfirmation=state.total > settings.high_value_threshold_inr or over_budget,
    )


async def view_cart(session: AsyncSession, user_id: uuid.UUID) -> CartOut:
    return cart_out(await load_cart(session, user_id))


async def add_to_cart(
    session: AsyncSession,
    user_id: uuid.UUID,
    dish_id: str,
    quantity: int = 1,
    replace_cart: bool = False,
) -> CartOut:
    """Add a dish (or more of it). Guards: dish exists, allergen, diet, open, one restaurant."""
    check_quantity(quantity)
    dish = await session.get(Dish, dish_id.strip().upper())
    if dish is None:
        raise NotFoundError(f"Dish {dish_id} not found.", "E_DISH_NOT_FOUND")
    profile = await get_profile(session, user_id)
    check_dish(dish, profile)
    restaurant = await session.get(Restaurant, dish.restaurant_id)
    check_open(restaurant)
    check_city(restaurant, profile)

    cart = await _active_cart(session, user_id, create=True)
    has_items = await session.scalar(select(exists().where(CartItem.cart_id == cart.id)))
    if has_items and cart.restaurant_id != dish.restaurant_id:
        if not replace_cart:
            raise RuleError(
                "Your cart holds dishes from another restaurant. "
                "Ask whether to replace the cart, then retry with replace_cart=true.",
                "E_MIXED_RESTAURANT",
                {
                    "cart_restaurant_id": cart.restaurant_id,
                    "dish_restaurant_id": dish.restaurant_id,
                },
            )
        await session.execute(delete(CartItem).where(CartItem.cart_id == cart.id))
    cart.restaurant_id = dish.restaurant_id
    cart.updated_at = func.now()

    item = await session.get(CartItem, (cart.id, dish.id))
    if item is None:
        session.add(
            CartItem(cart_id=cart.id, dish_id=dish.id, quantity=quantity, added_by_user_id=user_id)
        )
    else:
        check_quantity(item.quantity + quantity)
        item.quantity += quantity
    await session.commit()
    return await view_cart(session, user_id)


async def _cart_item(session: AsyncSession, user_id: uuid.UUID, dish_id: str):
    cart = await _active_cart(session, user_id, create=False)
    item = cart and await session.get(CartItem, (cart.id, dish_id.strip().upper()))
    if item is None:
        raise NotFoundError("That dish is not in your cart.")
    return cart, item


async def update_quantity(
    session: AsyncSession, user_id: uuid.UUID, dish_id: str, quantity: int
) -> CartOut:
    check_quantity(quantity)
    cart, item = await _cart_item(session, user_id, dish_id)
    dish = await session.get(Dish, item.dish_id)
    check_dish(dish, await get_profile(session, item.added_by_user_id))
    check_open(await session.get(Restaurant, dish.restaurant_id))
    item.quantity = quantity
    cart.updated_at = func.now()
    await session.commit()
    return await view_cart(session, user_id)


async def remove_item(session: AsyncSession, user_id: uuid.UUID, dish_id: str) -> CartOut:
    cart, item = await _cart_item(session, user_id, dish_id)
    await session.delete(item)
    cart.updated_at = func.now()
    await session.commit()
    return await view_cart(session, user_id)


async def clear_cart(session: AsyncSession, user_id: uuid.UUID) -> CartOut:
    cart = await _active_cart(session, user_id, create=False)
    if cart is not None:
        await session.execute(delete(CartItem).where(CartItem.cart_id == cart.id))
        cart.updated_at = func.now()
        await session.commit()
    return await view_cart(session, user_id)
