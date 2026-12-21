"""Daily caps on paid Sarvam calls: Genie chat and voice (speech-to-text, text-to-speech).

Each call counts against the user's own daily limit and a shared public limit. Judges (the
accounts in JUDGE_EMAILS) have their own per-judge limit and never use the public one.
"""

import uuid
from collections import Counter
from datetime import UTC, date, datetime, timedelta, timezone
from typing import Literal

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.db.models.users import User

IST = timezone(timedelta(hours=5, minutes=30))
Kind = Literal["chat", "voice"]

# shortcut: counts live in this process and reset on restart or per replica; move them to
# Postgres before running more than one instance.
_day: date | None = None
_counts: Counter = Counter()


async def allow(session: AsyncSession, user_id: uuid.UUID, kind: Kind) -> bool:
    """Count one Sarvam call. False when a limit is used up (the call is then not counted)."""
    global _day, _counts
    today = datetime.now(UTC).astimezone(IST).date()
    if today != _day:
        _day, _counts = today, Counter()
    user = await session.get(User, user_id)
    if user is not None and (user.email or "").lower() in settings.judge_email_set:
        limits = {(kind, user_id): getattr(settings, f"judge_{kind}_daily_limit")}
    else:
        limits = {
            (kind, user_id): getattr(settings, f"{kind}_user_daily_limit"),
            (kind, "public"): getattr(settings, f"{kind}_daily_limit"),
        }
    if any(_counts[key] >= limit for key, limit in limits.items()):
        return False
    _counts.update(limits.keys())
    return True
