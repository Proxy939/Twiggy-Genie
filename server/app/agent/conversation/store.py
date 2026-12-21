"""Conversations as one row per model message, and a per-session lock so two tabs (or a retry)
can't run turns of the same chat at once."""

import uuid

from pydantic_ai.messages import (
    ModelMessage,
    ModelMessagesTypeAdapter,
    ModelRequest,
    UserPromptPart,
)
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictError, NotFoundError
from app.db.models import ConversationMessage, ConversationSession
from app.db.session import get_sessionmaker

HISTORY_TURNS = 4  # whole turns, so a tool call is never separated from its result


async def open_session(session: AsyncSession, user_id: uuid.UUID, chat_id: str) -> uuid.UUID:
    """The caller's chat with this id, created on first use. Another user's id is 'not found'."""
    try:
        session_id = uuid.UUID(str(chat_id))
    except ValueError:
        raise NotFoundError(
            "Chat not found; the chat id must be a UUID.", "E_CHAT_NOT_FOUND"
        ) from None
    await session.execute(
        insert(ConversationSession)
        .values(id=session_id, user_id=user_id)
        .on_conflict_do_nothing(index_elements=["id"])
    )
    owner = await session.scalar(
        select(ConversationSession.user_id).where(ConversationSession.id == session_id)
    )
    await session.commit()
    if owner != user_id:
        raise NotFoundError("Chat not found.", "E_CHAT_NOT_FOUND")
    return session_id


async def lock(session_id: uuid.UUID) -> AsyncSession:
    """Hold a transaction-level advisory lock on the chat until the returned session closes."""
    holder = get_sessionmaker()()
    key = session_id.int & 0x7FFF_FFFF_FFFF_FFFF  # fits Postgres bigint
    if not await holder.scalar(select(func.pg_try_advisory_xact_lock(key))):
        await holder.close()
        raise ConflictError("Genie is still answering in this chat. Try again in a moment.",
                            "E_CHAT_BUSY")  # fmt: skip
    return holder


async def history(session: AsyncSession, session_id: uuid.UUID) -> list[ModelMessage]:
    """All messages of the last HISTORY_TURNS turns, oldest first."""
    turns = (
        select(ConversationMessage.turn_id)
        .where(ConversationMessage.session_id == session_id)
        .group_by(ConversationMessage.turn_id)
        .order_by(func.max(ConversationMessage.id).desc())
        .limit(HISTORY_TURNS)
    )
    rows = await session.scalars(
        select(ConversationMessage.payload)
        .where(ConversationMessage.session_id == session_id, ConversationMessage.turn_id.in_(turns))
        .order_by(ConversationMessage.id)
    )
    return ModelMessagesTypeAdapter.validate_python(list(rows))


def _role(message: ModelMessage) -> str:
    if not isinstance(message, ModelRequest):
        return "assistant"
    return "user" if any(isinstance(p, UserPromptPart) for p in message.parts) else "tool"


async def save(session_id: uuid.UUID, turn_id: uuid.UUID, messages: list[ModelMessage]) -> None:
    payloads = ModelMessagesTypeAdapter.dump_python(messages, mode="json")
    async with get_sessionmaker()() as session:
        session.add_all(
            ConversationMessage(
                session_id=session_id,
                turn_id=turn_id,
                role=_role(message),
                payload=payload,
                usage=payload.get("usage"),  # model responses only
            )
            for message, payload in zip(messages, payloads, strict=True)
        )
        await session.commit()
