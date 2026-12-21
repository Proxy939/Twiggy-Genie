"""Opaque bearer tokens shared by the web app, MCP and eval users. Only hashes are stored."""

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import AuthError, ConflictError, NotFoundError
from app.core.security import hash_password, hash_token, new_token, verify_password
from app.db.models import AuthToken, User
from app.modules.users.service import create_user, get_me
from app.schemas.auth import EvalTokenIn, McpTokenOut, SessionOut, SignupIn

EVAL_USER_MAX_AGE = timedelta(hours=48)
_EVAL_PURGE_LOCK = 7_402_001  # pg advisory lock key, any constant unique to this job


@dataclass(frozen=True)
class Principal:
    user_id: uuid.UUID
    token_id: uuid.UUID


async def _issue(session: AsyncSession, user_id: uuid.UUID, kind: str) -> tuple[AuthToken, str]:
    ttl_hours = {"web": settings.token_ttl_hours, "eval": settings.eval_token_ttl_hours}.get(kind)
    raw = new_token()
    row = AuthToken(
        user_id=user_id,
        token_hash=hash_token(raw),
        kind=kind,
        expires_at=datetime.now(UTC) + timedelta(hours=ttl_hours) if ttl_hours else None,
    )
    session.add(row)
    await session.flush()
    return row, raw


async def verify_token(session: AsyncSession, raw: str) -> Principal | None:
    row = await session.scalar(
        select(AuthToken).where(
            AuthToken.token_hash == hash_token(raw),
            AuthToken.revoked_at.is_(None),
            or_(AuthToken.expires_at.is_(None), AuthToken.expires_at > func.now()),
        )
    )
    if row is None:
        return None
    now = datetime.now(UTC)
    if row.last_used_at is None or now - row.last_used_at > timedelta(minutes=1):
        row.last_used_at = now
        await session.commit()
    return Principal(user_id=row.user_id, token_id=row.id)


async def signup(session: AsyncSession, data: SignupIn) -> SessionOut:
    profile = data.model_dump(exclude={"email", "password"})
    try:
        user = await create_user(
            session, profile, email=data.email, password_hash=hash_password(data.password)
        )
    except IntegrityError:
        await session.rollback()
        raise ConflictError("An account with this email already exists.", "E_EMAIL_TAKEN") from None
    _, raw = await _issue(session, user.id, "web")
    await session.commit()
    return SessionOut(token=raw, user=await get_me(session, user.id))


async def login(session: AsyncSession, email: str, password: str) -> SessionOut:
    user = await session.scalar(select(User).where(User.email == email))
    # Same error for unknown email and wrong password, so accounts can't be enumerated.
    if not verify_password(user.password_hash if user else None, password):
        raise AuthError("Wrong email or password.", "E_BAD_CREDENTIALS")
    _, raw = await _issue(session, user.id, "web")
    await session.commit()
    return SessionOut(token=raw, user=await get_me(session, user.id))


async def revoke_token(session: AsyncSession, user_id: uuid.UUID, token_id: uuid.UUID) -> None:
    result = await session.execute(
        update(AuthToken)
        .where(
            AuthToken.id == token_id,
            AuthToken.user_id == user_id,
            AuthToken.revoked_at.is_(None),
        )
        .values(revoked_at=func.now())
    )
    if result.rowcount == 0:
        raise NotFoundError("Token not found.")
    await session.commit()


async def create_mcp_token(session: AsyncSession, user_id: uuid.UUID) -> McpTokenOut:
    row, raw = await _issue(session, user_id, "mcp")
    await session.commit()
    return McpTokenOut(id=row.id, token=raw, kind=row.kind, created_at=row.created_at)


async def create_eval_token(session: AsyncSession, data: EvalTokenIn) -> str:
    """Fresh password-less user with the requested profile, plus an eval token for it."""
    profile = {
        "city": data.city,
        "diet": data.diet,
        "allergens": data.allergens,
        "default_budget_inr": data.budget,
    }
    user = await create_user(session, profile, is_eval_user=True)
    _, raw = await _issue(session, user.id, "eval")
    # Housekeeping on the write path (no worker); the lock lets one instance at a time run it.
    if await session.scalar(select(func.pg_try_advisory_xact_lock(_EVAL_PURGE_LOCK))):
        await session.execute(
            delete(User).where(
                User.is_eval_user, User.created_at < datetime.now(UTC) - EVAL_USER_MAX_AGE
            )
        )
    await session.commit()
    return raw
