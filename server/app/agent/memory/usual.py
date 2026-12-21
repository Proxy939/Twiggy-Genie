"""G2 memory: the user's usual dish, from their real orders (never from chat logs)."""

import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Order, OrderItem, Restaurant


async def usual(session: AsyncSession, user_id: uuid.UUID) -> str | None:
    """'<dish> (<dish_id>) from <restaurant> (<id>), ordered N times', or None without orders."""
    row = (
        await session.execute(
            select(
                OrderItem.name_snapshot,
                OrderItem.dish_id,
                Restaurant.name,
                Restaurant.id,
                func.count().label("times"),
            )
            .join(Order, Order.id == OrderItem.order_id)
            .join(Restaurant, Restaurant.id == Order.restaurant_id)
            .where(Order.user_id == user_id, Order.cancelled_at.is_(None))
            .group_by(OrderItem.name_snapshot, OrderItem.dish_id, Restaurant.name, Restaurant.id)
            .order_by(func.count().desc(), func.max(Order.placed_at).desc())
            .limit(1)
        )
    ).first()
    if row is None:
        return None
    dish, dish_id, restaurant, restaurant_id, times = row
    return f"{dish} ({dish_id}) from {restaurant} ({restaurant_id}), ordered {times} times"
