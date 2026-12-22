"""Group chat: the owner and members of a group cart talk while they pick dishes. Genie answers
only messages that mention @genie. Access is the group cart's SQL check; read-only once ordered."""

import logging
import re
import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agent.orchestration import group_genie
from app.core.exceptions import AppError
from app.core.rate_limit import RateLimiter
from app.db.models import GroupMessage
from app.modules.carts import group
from app.schemas.carts import GroupChatOut, GroupMessageOut

MENTION = re.compile(r"(?<![\w@])@genie\b", re.IGNORECASE)  # not email@genie.com
_genie_limit = RateLimiter(limit=6, window_seconds=60)
log = logging.getLogger(__name__)


async def list_messages(
    session: AsyncSession, user_id: uuid.UUID, cart_id: uuid.UUID
) -> GroupChatOut:
    cart = await group._group_cart(session, user_id, cart_id)
    rows = list(
        await session.scalars(
            select(GroupMessage)
            .where(GroupMessage.cart_id == cart.id)
            .order_by(GroupMessage.id.desc())
            .limit(100)
        )
    )[::-1]
    names = await group._names(session, {m.author_id for m in rows if m.author_id})
    return GroupChatOut(
        messages=[
            GroupMessageOut(
                id=m.id,
                sender_name=names.get(m.author_id, "Guest") if m.author_id else "Genie",
                mine=m.author_id == user_id,
                genie=m.author_id is None,
                body=m.body,
                created_at=m.created_at,
            )
            for m in rows
        ],
        read_only=cart.status != "active",
    )


async def post_message(
    session: AsyncSession, user_id: uuid.UUID, cart_id: uuid.UUID, body: str
) -> GroupChatOut:
    cart = await group._writable(session, user_id, cart_id)
    mentioned = bool(MENTION.search(body))
    if mentioned:
        _genie_limit.check(str(user_id))
    session.add(GroupMessage(cart_id=cart.id, author_id=user_id, body=body))
    await session.commit()  # releases the cart row lock before the model call

    genie_error = None
    if mentioned:
        try:
            reply = await group_genie.answer(session, user_id, cart, body)
            if not reply:
                raise ValueError("empty Genie reply")
            session.add(GroupMessage(cart_id=cart.id, author_id=None, body=reply[:1000]))
            await session.commit()
        except AppError as exc:
            await session.rollback()
            genie_error = exc.message
        except Exception:
            await session.rollback()
            log.exception("group Genie failed")
            genie_error = "Genie couldn't answer right now. Try again."
    out = await list_messages(session, user_id, cart_id)
    out.genie_error = genie_error
    return out
