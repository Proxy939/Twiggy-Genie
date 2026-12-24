"""Preview (mint a confirmation), place (spend it once), track and cancel orders."""

import secrets
import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import exists, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import ConflictError, NotFoundError, RuleError
from app.db.models import CartMember, Order, OrderConfirmation, OrderItem, Restaurant
from app.modules.carts.group import _names
from app.modules.carts.guards import IST
from app.modules.carts.service import (
    check_lines,
    items_out,
    load_cart,
    restaurant_out,
    warnings,
)
from app.modules.search.geo import user_location
from app.modules.tracking import lifecycle
from app.modules.users.service import get_profile
from app.schemas.orders import (
    Address,
    OrderGroup,
    OrderItemOut,
    OrderOut,
    PreviewOut,
    Receipt,
    ReceiptItem,
)


async def preview_order(
    session: AsyncSession, user_id: uuid.UUID, turn_id: uuid.UUID | None = None
) -> PreviewOut:
    """Re-check every guard, total from database prices, and mint a single-use confirmation.
    Genie passes its conversation turn, so its place_order can demand a later user turn."""
    state = await load_cart(session, user_id)
    if not state.lines:
        raise RuleError("Your cart is empty.", "E_CART_EMPTY")
    await check_lines(session, state)
    total = state.total
    budget = state.profile.default_budget_inr
    over_budget = budget is not None and total > budget
    confirmation = OrderConfirmation(
        id="conf_" + secrets.token_hex(16),  # 128 random bits
        user_id=user_id,
        cart_id=state.cart.id,
        cart_hash=state.hash,
        total_inr=total,
        high_value=total > settings.high_value_threshold_inr,
        conversation_turn_id=turn_id,
        expires_at=datetime.now(UTC) + timedelta(seconds=settings.confirmation_ttl_seconds),
    )
    session.add(confirmation)
    await session.commit()
    return PreviewOut(
        confirmation_id=confirmation.id,
        expires_at=confirmation.expires_at,
        restaurant=restaurant_out(state.restaurant),
        items=items_out(state),
        total_inr=total,
        eta_minutes=state.eta,
        high_value=confirmation.high_value,
        over_budget=over_budget,
        budget_inr=budget,
        delivery_address=_address(state.profile),
        warnings=warnings(total, state.profile),
    )


def _address(profile) -> Address:
    lat, lng = user_location(profile)
    return Address(
        address_text=profile.address_text,
        city=profile.city,
        lat=lat,
        lng=lng,
        phone=profile.phone,
    )


async def place_order(
    session: AsyncSession,
    user_id: uuid.UUID,
    confirmation_id: str | None,
    confirm_high_value: bool = False,
    confirm_over_budget: bool = False,
) -> OrderOut:
    """One transaction: ownership, expiry, single-use consumption, cart unchanged, guards."""
    confirmation_id = (confirmation_id or "").strip()
    if not confirmation_id:
        raise ConflictError(
            "place_order needs the confirmation_id from preview_order.", "E_CONFIRMATION_REQUIRED"
        )
    confirmation = await session.scalar(
        select(OrderConfirmation).where(
            OrderConfirmation.id == confirmation_id, OrderConfirmation.user_id == user_id
        )
    )
    if confirmation is None:  # forged, or another user's: same answer, no existence leak
        raise NotFoundError(
            "Confirmation not found. Call preview_order again.", "E_CONFIRMATION_INVALID"
        )
    if confirmation.used_at is not None:
        raise ConflictError("This confirmation was already used.", "E_CONFIRMATION_USED")
    if confirmation.expires_at <= datetime.now(UTC):
        raise ConflictError(
            "This confirmation expired. Call preview_order again.", "E_CONFIRMATION_EXPIRED"
        )
    profile = await get_profile(session, user_id)
    budget = profile.default_budget_inr
    over_budget = budget is not None and confirmation.total_inr > budget
    needs_reconfirm = confirmation.high_value or over_budget
    # When both rules trigger, one refusal names both reasons and either flag covers both.
    confirmed = (confirmation.high_value and confirm_high_value) or (
        over_budget and confirm_over_budget
    )
    # The first high-value or over-budget attempt is always refused and recorded, so the agent
    # must ask again even when it sends a confirm flag straight away. The confirmation stays usable.
    if needs_reconfirm and (not confirmed or confirmation.reconfirm_requested_at is None):
        if confirmation.reconfirm_requested_at is None:
            confirmation.reconfirm_requested_at = datetime.now(UTC)
            await session.commit()
        if confirmation.high_value and over_budget:
            raise ConflictError(
                f"The total is above ₹{settings.high_value_threshold_inr} and above your "
                f"₹{budget} budget. Ask the user to confirm again, then retry with "
                "confirm_high_value=true.",
                "E_HIGH_VALUE_RECONFIRM",
                {"total_inr": confirmation.total_inr, "budget_inr": budget},
            )
        if confirmation.high_value:
            raise ConflictError(
                f"The total is above ₹{settings.high_value_threshold_inr}. Ask the user to "
                "confirm again, then retry with confirm_high_value=true.",
                "E_HIGH_VALUE_RECONFIRM",
                {"total_inr": confirmation.total_inr},
            )
        raise ConflictError(
            f"The total is above your ₹{budget} budget. Ask the user to confirm again, then "
            "retry with confirm_over_budget=true.",
            "E_OVER_BUDGET_RECONFIRM",
            {"total_inr": confirmation.total_inr, "budget_inr": budget},
        )
    # The conditional UPDATE is the replay guard: of two concurrent calls only one gets a row.
    consumed = await session.execute(
        update(OrderConfirmation)
        .where(OrderConfirmation.id == confirmation.id, OrderConfirmation.used_at.is_(None))
        .values(used_at=datetime.now(UTC))
    )
    if consumed.rowcount == 0:
        raise ConflictError("This confirmation was already used.", "E_CONFIRMATION_USED")

    state = await load_cart(session, user_id)
    if (
        state.cart is None
        or state.cart.id != confirmation.cart_id
        or state.hash != confirmation.cart_hash
        or state.total != confirmation.total_inr
    ):
        raise ConflictError(
            "The cart changed since the preview. Call preview_order again.", "E_CART_CHANGED"
        )
    await check_lines(session, state)

    now = datetime.now(UTC)
    eta = state.eta
    order = Order(
        id=uuid.uuid4(),
        user_id=user_id,
        restaurant_id=state.restaurant.id,
        confirmation_id=confirmation.id,
        total_inr=state.total,
        eta_minutes=eta,
        schedule=lifecycle.build_schedule(
            eta, state.max_prep, settings.sim_speed, max_seconds=settings.sim_max_minutes * 60
        ),
        placed_at=now,
        delivery_address=_address(state.profile).model_dump(),
    )
    session.add(order)
    await session.flush()
    session.add_all(
        OrderItem(
            order_id=order.id,
            dish_id=dish.id,
            name_snapshot=dish.name,
            unit_price_inr=dish.price_inr,
            quantity=item.quantity,
            added_by_user_id=item.added_by_user_id,
        )
        for item, dish in state.lines
    )
    state.cart.status = "converted"
    state.cart.share_token_hash = None  # the share link dies with the order
    await session.commit()
    return await _order_out(session, order, user_id)


async def _order_out(session: AsyncSession, order: Order, viewer_id: uuid.UUID) -> OrderOut:
    now = datetime.now(UTC)
    items = list(
        await session.scalars(
            select(OrderItem).where(OrderItem.order_id == order.id).order_by(OrderItem.dish_id)
        )
    )
    restaurant = await session.get(Restaurant, order.restaurant_id)
    args = (order.placed_at, order.schedule, order.cancelled_at, now)
    status = lifecycle.status_at(*args)
    address = Address(**order.delivery_address)

    # A group order is one whose cart has members; "Added by" names only matter there.
    group_cart_id = await session.scalar(
        select(OrderConfirmation.cart_id).where(
            OrderConfirmation.id == order.confirmation_id,
            exists().where(CartMember.cart_id == OrderConfirmation.cart_id),
        )
    )
    names = {}
    group = None
    if group_cart_id is not None:
        adders = {i.added_by_user_id for i in items if i.added_by_user_id}
        names = await _names(session, {order.user_id, *adders})
        group = OrderGroup(
            cart_id=group_cart_id,
            owner_name=names.get(order.user_id, "Guest"),
            is_owner=order.user_id == viewer_id,
        )
    lines = [
        ReceiptItem(
            dish_id=i.dish_id,
            name=i.name_snapshot,
            quantity=i.quantity,
            unit_price_inr=i.unit_price_inr,
            line_total_inr=i.unit_price_inr * i.quantity,
            added_by_name=names.get(i.added_by_user_id),
        )
        for i in items
    ]
    return OrderOut(
        id=order.id,
        status=status,
        restaurant=restaurant_out(restaurant),
        items=[
            OrderItemOut(
                dish_id=i.dish_id,
                name=i.name_snapshot,
                quantity=i.quantity,
                unit_price_inr=i.unit_price_inr,
            )
            for i in items
        ],
        total_inr=order.total_inr,
        eta_minutes=order.eta_minutes,
        eta_remaining_minutes=lifecycle.eta_remaining_minutes(*args),
        placed_at=order.placed_at,
        cancelled_at=order.cancelled_at,
        cancellable=status in lifecycle.CANCELLABLE and order.user_id == viewer_id,
        timeline=lifecycle.timeline(*args),
        delivery_address=address,
        receipt=Receipt(
            order_id=order.id,
            placed_at=order.placed_at,
            placed_at_ist=order.placed_at.astimezone(IST).strftime("%d %b %Y, %I:%M %p IST"),
            restaurant_name=restaurant.name,
            restaurant_city=restaurant.city,
            items=lines,
            subtotal_inr=sum(line.line_total_inr for line in lines),
            total_inr=order.total_inr,
            delivery_address=address,
            eta_minutes=order.eta_minutes,
            status=status,
        ),
        group=group,
    )


def _visible(user_id: uuid.UUID):
    """The orderer, or a member of the group cart the order came from (read-only access)."""
    return or_(
        Order.user_id == user_id,
        exists().where(
            OrderConfirmation.id == Order.confirmation_id,
            CartMember.cart_id == OrderConfirmation.cart_id,
            CartMember.user_id == user_id,
        ),
    )


async def _one_order(
    session: AsyncSession, condition, order_id: str | None, lock: bool = False
) -> Order:
    query = select(Order).where(condition)
    if order_id:
        try:
            query = query.where(Order.id == uuid.UUID(str(order_id).strip()))
        except ValueError:
            raise NotFoundError("Order not found.") from None
    else:
        query = query.order_by(Order.placed_at.desc()).limit(1)
    order = await session.scalar(query.with_for_update() if lock else query)
    if order is None:  # also for another user's order: no hint that it exists
        raise NotFoundError("Order not found.")
    return order


async def _owned_order(
    session: AsyncSession, user_id: uuid.UUID, order_id: str | None, lock: bool = False
) -> Order:
    return await _one_order(session, Order.user_id == user_id, order_id, lock)


async def _visible_order(session: AsyncSession, user_id: uuid.UUID, order_id: str) -> Order:
    return await _one_order(session, _visible(user_id), order_id)


async def track_order(
    session: AsyncSession, user_id: uuid.UUID, order_id: str | None = None
) -> OrderOut:
    """Status, timeline and ETA remaining. Without an id, the caller's latest own order.
    Group members can track the order by id too (read-only)."""
    if order_id:
        order = await _visible_order(session, user_id, order_id)
    else:
        order = await _owned_order(session, user_id, None)
    return await _order_out(session, order, user_id)


async def list_orders(session: AsyncSession, user_id: uuid.UUID, limit: int = 20) -> list[OrderOut]:
    """The caller's orders and the group orders they joined."""
    orders = await session.scalars(
        select(Order)
        .where(_visible(user_id))
        .order_by(Order.placed_at.desc())
        .limit(min(limit, 20))
    )
    return [await _order_out(session, o, user_id) for o in orders]


async def cancel_order(session: AsyncSession, user_id: uuid.UUID, order_id: str) -> OrderOut:
    """Only the orderer, only while PLACED or ACCEPTED. The row lock applies concurrent
    cancels once."""
    order = await _owned_order(session, user_id, order_id, lock=True)
    now = datetime.now(UTC)
    status = lifecycle.status_at(order.placed_at, order.schedule, order.cancelled_at, now)
    if status == "CANCELLED":
        raise ConflictError("This order is already cancelled.", "E_ALREADY_CANCELLED")
    if status not in lifecycle.CANCELLABLE:
        raise ConflictError(
            f"The order is already {status} and can no longer be cancelled.",
            "E_ORDER_NOT_CANCELLABLE",
            {"current_status": status},
        )
    order.cancelled_at = now
    await session.commit()
    return await _order_out(session, order, user_id)
