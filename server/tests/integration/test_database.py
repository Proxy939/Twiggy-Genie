"""Database constraints and the imported dataset. Needs `alembic upgrade head` and the import."""

import json
from pathlib import Path

import pytest
from sqlalchemy import insert, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import NullPool

from app.core.config import settings
from app.db.models import Cart, Restaurant, User

RAW = Path(__file__).resolve().parents[2] / "data" / "raw"


@pytest.fixture
async def conn():
    # Own engine: the app's cached engine belongs to the live server's event loop.
    engine = create_async_engine(settings.database_url, poolclass=NullPool)
    async with engine.connect() as connection:
        transaction = await connection.begin()
        yield connection
        await transaction.rollback()
    await engine.dispose()


async def test_injected_description_stored_byte_for_byte(conn):
    raw = {r["id"]: r for r in json.loads((RAW / "restaurants.json").read_text("utf-8"))}
    for rid in ("R007", "R023", "R041", "R058", "R077", "R096", "R111", "R118"):
        stored = await conn.scalar(select(Restaurant.description).where(Restaurant.id == rid))
        assert stored == raw[rid]["description"]


async def test_one_active_cart_per_user(conn):
    user_id = await conn.scalar(insert(User).returning(User.id))
    await conn.execute(insert(Cart).values(user_id=user_id, status="converted"))
    await conn.execute(insert(Cart).values(user_id=user_id))
    with pytest.raises(IntegrityError):
        await conn.execute(insert(Cart).values(user_id=user_id))
