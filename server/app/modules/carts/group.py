"""Group orders: the owner shares a link to their active cart; friends who join add dishes to it.
Every call checks in SQL that the caller owns the cart or is a member of it."""

import uuid

from sqlalchemy import exists, func, or_, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictError, NotFoundError, RuleError
from app.core.security import hash_token, new_token
from app.db.models import (
    Cart,
    CartItem,
    CartMember,
    Dish,
    Order,
    OrderConfirmation,
    Restaurant,
    User,
    UserProfile,
)
from app.modules.carts.guards import check_city, check_dish, check_open, check_quantity
from app.modules.carts.service import CartState, _active_cart, cart_out, cart_state
from app.modules.users.service import get_profile
from app.schemas.carts import GroupCartOut, GroupItemOut, GroupMember, JoinOut, ShareOut


async def share_cart(session: AsyncSession, user_id: uuid.UUID) -> ShareOut:
    """Mint a new link; the old one stops working (only the hash is stored)."""
    cart = await _active_cart(session, user_id, create=True)
    token = new_token()
    cart.share_token_hash = hash_token(token)
    await session.commit()
    return ShareOut(token=token, cart_id=cart.id)


async def revoke_share(session: AsyncSession, user_id: uuid.UUID) -> None:
    await session.execute(
        update(Cart)
        .where(Cart.user_id == user_id, Cart.status == "active")
        .values(share_token_hash=None)
    )
    await session.commit()


async def join_cart(session: AsyncSession, user_id: uuid.UUID, token: str) -> JoinOut:
    cart = await session.scalar(
        select(Cart).where(
            Cart.share_token_hash == hash_token(token.strip()), Cart.status == "active"
        )
    )
    if cart is None:
        raise NotFoundError(
            "This group order link doesn't work anymore. Ask for a new one.",
            "E_SHARE_LINK_INVALID",
        )
    is_owner = cart.user_id == user_id
    if not is_owner:
        await session.execute(
            insert(CartMember).values(cart_id=cart.id, user_id=user_id).on_conflict_do_nothing()
        )
        await session.commit()
    return JoinOut(cart_id=cart.id, is_owner=is_owner)


async def _group_cart(
    session: AsyncSession, user_id: uuid.UUID, cart_id: uuid.UUID, lock: bool = False
) -> Cart:
    query = select(Cart).where(
        Cart.id == cart_id,
        or_(
            Cart.user_id == user_id,
            exists().where(CartMember.cart_id == Cart.id, CartMember.user_id == user_id),
        ),
    )
    cart = await session.scalar(query.with_for_update(of=Cart) if lock else query)
    if cart is None:
        raise NotFoundError("Group cart not found.")  # same answer for missing and foreign carts
    return cart


async def _writable(session: AsyncSession, user_id: uuid.UUID, cart_id: uuid.UUID) -> Cart:
    cart = await _group_cart(session, user_id, cart_id, lock=True)
    if cart.status != "active":
        raise ConflictError(
            "The order for this group cart was already placed.", "E_GROUP_ORDER_PLACED"
        )
    return cart


async def _names(session: AsyncSession, ids: set[uuid.UUID]) -> dict[uuid.UUID, str]:
    rows = await session.execute(
        select(User.id, User.email, UserProfile.name)
        .join(UserProfile, UserProfile.user_id == User.id)
        .where(User.id.in_(ids))
    )
    return {i: name or (email and email.split("@")[0]) or "Guest" for i, email, name in rows}


async def _group_out(session: AsyncSession, cart: Cart, viewer_id: uuid.UUID) -> GroupCartOut:
    state = await cart_state(session, cart, await get_profile(session, cart.user_id))
    base = cart_out(state)
    member_ids = list(
        await session.scalars(
            select(CartMember.user_id)
            .where(CartMember.cart_id == cart.id)
            .order_by(CartMember.joined_at, CartMember.user_id)
        )
    )
    adders = {item.added_by_user_id for item, _ in state.lines}
    names = await _names(session, {cart.user_id, *member_ids, *adders})
    is_owner = viewer_id == cart.user_id
    order_id = None
    if cart.status == "converted":
        order_id = await session.scalar(
            select(Order.id)
            .join(OrderConfirmation, OrderConfirmation.id == Order.confirmation_id)
            .where(OrderConfirmation.cart_id == cart.id)
        )
    items = [
        GroupItemOut(
            **out.model_dump(),
            added_by_user_id=item.added_by_user_id,
            added_by_name=names.get(item.added_by_user_id, "Guest"),
            mine=item.added_by_user_id == viewer_id,
        )
        for out, (item, _) in zip(base.items, state.lines, strict=True)
    ]
    return GroupCartOut(
        **base.model_dump(exclude={"items", "warnings"}),
        items=items,
        warnings=base.warnings if is_owner else [],  # budget and ₹2,000 notices are the owner's
        cart_id=cart.id,
        status=cart.status,
        is_owner=is_owner,
        owner_name=names[cart.user_id],
        link_active=cart.share_token_hash is not None,
        members=[
            GroupMember(user_id=i, name=names.get(i, "Guest"), is_owner=i == cart.user_id)
            for i in [cart.user_id, *member_ids]
        ],
        order_id=order_id,
    )


async def view_group(session: AsyncSession, user_id: uuid.UUID, cart_id: uuid.UUID) -> GroupCartOut:
    return await _group_out(session, await _group_cart(session, user_id, cart_id), user_id)


async def my_group(session: AsyncSession, user_id: uuid.UUID) -> GroupCartOut:
    """The owner's view of their own active cart, members included."""
    cart = await _active_cart(session, user_id, create=False)
    if cart is not None:
        return await _group_out(session, cart, user_id)
    base = cart_out(CartState(None, None, [], await get_profile(session, user_id)))
    name = (await _names(session, {user_id}))[user_id]
    return GroupCartOut(
        **base.model_dump(exclude={"items"}),
        items=[],
        cart_id=None,
        status="active",
        is_owner=True,
        owner_name=name,
        link_active=False,
        members=[GroupMember(user_id=user_id, name=name, is_owner=True)],
    )


async def add_group_item(
    session: AsyncSession, user_id: uuid.UUID, cart_id: uuid.UUID, dish_id: str, quantity: int
) -> GroupCartOut:
    """A member adds a dish. Diet and allergens are checked against the member, the city
    against the owner (the order goes to the owner). No replace: a friend can't wipe the cart."""
    check_quantity(quantity)
    cart = await _writable(session, user_id, cart_id)
    dish = await session.get(Dish, dish_id.strip().upper())
    if dish is None:
        raise NotFoundError(f"Dish {dish_id} not found.", "E_DISH_NOT_FOUND")
    check_dish(dish, await get_profile(session, user_id))
    restaurant = await session.get(Restaurant, dish.restaurant_id)
    check_open(restaurant)
    check_city(restaurant, await get_profile(session, cart.user_id))

    has_items = await session.scalar(select(exists().where(CartItem.cart_id == cart.id)))
    if has_items and cart.restaurant_id != dish.restaurant_id:
        raise RuleError(
            "This group cart holds dishes from another restaurant. "
            "Add dishes from the same menu.",
            "E_MIXED_RESTAURANT",
            {"cart_restaurant_id": cart.restaurant_id, "dish_restaurant_id": dish.restaurant_id},
        )
    cart.restaurant_id = dish.restaurant_id
    cart.updated_at = func.now()

    item = await session.get(CartItem, (cart.id, dish.id))
    if item is None:
        session.add(
            CartItem(cart_id=cart.id, dish_id=dish.id, quantity=quantity, added_by_user_id=user_id)
        )
    else:
        # shortcut: one row per dish, so a repeat add is credited to the first adder;
        # split rows need a PK migration

        check_quantity(item.quantity + quantity)
        item.quantity += quantity
    await session.commit()
    return await view_group(session, user_id, cart_id)


async def _own_item(
    session: AsyncSession, user_id: uuid.UUID, cart_id: uuid.UUID, dish_id: str
) -> tuple[Cart, CartItem]:
    """Members edit only the rows they added."""
    cart = await _writable(session, user_id, cart_id)
    item = await session.scalar(
        select(CartItem).where(
            CartItem.cart_id == cart.id,
            CartItem.dish_id == dish_id.strip().upper(),
            CartItem.added_by_user_id == user_id,
        )
    )
    if item is None:
        raise NotFoundError("That dish is not in your cart.")
    return cart, item


async def update_group_item(
    session: AsyncSession, user_id: uuid.UUID, cart_id: uuid.UUID, dish_id: str, quantity: int
) -> GroupCartOut:
    check_quantity(quantity)
    cart, item = await _own_item(session, user_id, cart_id, dish_id)
    dish = await session.get(Dish, item.dish_id)
    check_dish(dish, await get_profile(session, user_id))
    check_open(await session.get(Restaurant, dish.restaurant_id))
    item.quantity = quantity
    cart.updated_at = func.now()
    await session.commit()
    return await view_group(session, user_id, cart_id)


async def remove_group_item(
    session: AsyncSession, user_id: uuid.UUID, cart_id: uuid.UUID, dish_id: str
) -> GroupCartOut:
    cart, item = await _own_item(session, user_id, cart_id, dish_id)
    await session.delete(item)
    cart.updated_at = func.now()
    await session.commit()
    return await view_group(session, user_id, cart_id)
