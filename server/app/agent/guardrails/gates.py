"""Genie-only gates, enforced in code on top of the commerce guards every client gets."""

import uuid
from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictError, RuleError
from app.db.models import OrderConfirmation

MAX_TOOL_CALLS = 8


@dataclass
class Turn:
    """One user message being answered."""

    user_id: uuid.UUID
    session_id: uuid.UUID
    turn_id: uuid.UUID
    started_at: datetime  # when the user's message arrived
    tool_calls: int = 0


def count_tool_call(turn: Turn) -> None:
    if turn.tool_calls >= MAX_TOOL_CALLS:
        raise RuleError(
            f"No more tools this turn (limit {MAX_TOOL_CALLS}). Summarise where things stand and "
            "ask the user how to continue.",
            "E_TOOL_LIMIT",
        )
    turn.tool_calls += 1


async def check_place(
    session: AsyncSession,
    turn: Turn,
    confirmation_id: str,
    confirm_high_value: bool,
    confirm_over_budget: bool = False,
) -> None:
    """place_order from Genie needs a preview minted in an earlier user turn of this chat, and a
    high-value or over-budget retry needs a user turn after the backend's refusal."""
    confirmation = await session.scalar(
        select(OrderConfirmation).where(
            OrderConfirmation.id == (confirmation_id or "").strip(),
            OrderConfirmation.user_id == turn.user_id,
        )
    )
    if confirmation is None:
        return  # place_order itself gives the precise error (required, invalid)
    if confirmation.conversation_turn_id in (None, turn.turn_id):
        raise ConflictError(
            "The user has not answered this preview yet. Show it and wait for their next "
            "message before placing the order.",
            "E_CONFIRM_IN_NEXT_TURN",
        )
    asked_at = confirmation.reconfirm_requested_at
    if (
        (confirm_high_value or confirm_over_budget)
        and asked_at is not None
        and asked_at >= turn.started_at
    ):
        if confirmation.high_value:
            raise ConflictError(
                "The user must confirm the high total again in a new message first.",
                "E_HIGH_VALUE_RECONFIRM",
                {"total_inr": confirmation.total_inr},
            )
        raise ConflictError(
            "The user must confirm going above their budget in a new message first.",
            "E_OVER_BUDGET_RECONFIRM",
            {"total_inr": confirmation.total_inr},
        )
