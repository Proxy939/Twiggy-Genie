import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.db.models import User, UserProfile
from app.schemas.users import MeOut, ProfileOut, ProfileUpdate


async def create_user(
    session: AsyncSession,
    profile: dict,
    *,
    email: str | None = None,
    password_hash: str | None = None,
    is_eval_user: bool = False,
) -> User:
    """Insert a user and profile; the caller commits."""
    user = User(email=email, password_hash=password_hash, is_eval_user=is_eval_user)
    session.add(user)
    await session.flush()
    session.add(UserProfile(user_id=user.id, **profile))
    await session.flush()
    return user


async def get_profile(session: AsyncSession, user_id: uuid.UUID) -> UserProfile:
    profile = await session.get(UserProfile, user_id)
    if profile is None:
        raise NotFoundError("User not found.")
    return profile


async def get_me(session: AsyncSession, user_id: uuid.UUID) -> MeOut:
    user = await session.get(User, user_id)
    profile = await session.get(UserProfile, user_id)
    if user is None or profile is None:
        raise NotFoundError("User not found.")
    return MeOut(
        id=user.id,
        email=user.email,
        is_eval_user=user.is_eval_user,
        profile=ProfileOut.model_validate(profile),
    )


async def update_profile(session: AsyncSession, user_id: uuid.UUID, data: ProfileUpdate) -> MeOut:
    profile = await session.get(UserProfile, user_id)
    if profile is None:
        raise NotFoundError("User not found.")
    changes = data.model_dump(exclude_unset=True)
    if "city" in changes and "lat" not in changes and "lng" not in changes:
        changes |= {"lat": None, "lng": None}  # old coordinates belong to the old city
    for field, value in changes.items():
        if value is not None or field not in ("city", "diet", "allergens"):  # NOT NULL columns
            setattr(profile, field, value)
    await session.commit()
    return await get_me(session, user_id)
