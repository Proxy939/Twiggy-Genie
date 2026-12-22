"""Migrations up, down and up again, on a scratch database so twiggy_test stays untouched."""

import os
import subprocess
import sys
from contextlib import asynccontextmanager
from pathlib import Path

import asyncpg
from sqlalchemy.engine import make_url

from app.core.config import settings

SERVER = Path(__file__).resolve().parents[2]
SCRATCH = "twiggy_migrate_test"
COLUMNS = {("user_profiles", "phone"), ("dishes", "embedding")}
COLUMNS_0004 = {("order_items", "added_by_user_id"), ("group_messages", "body")}


async def _columns(url, wanted=COLUMNS) -> set[tuple[str, str]]:
    conn = await asyncpg.connect(url.render_as_string(hide_password=False))
    try:
        rows = await conn.fetch(
            "SELECT table_name, column_name FROM information_schema.columns"
            " WHERE table_schema = 'public'"
        )
    finally:
        await conn.close()
    return {(r["table_name"], r["column_name"]) for r in rows} & wanted


@asynccontextmanager
async def _scratch():
    """Yields (alembic runner, scratch url) for a fresh empty database."""
    base = make_url(settings.database_url)
    admin = base.set(drivername="postgresql", database="postgres")
    env = {
        **os.environ,
        "DATABASE_URL": base.set(database=SCRATCH).render_as_string(hide_password=False),
        "MIGRATIONS_DATABASE_URL": "",
    }

    def alembic(*args):
        subprocess.run([sys.executable, "-m", "alembic", *args], cwd=SERVER, env=env, check=True)

    conn = await asyncpg.connect(admin.render_as_string(hide_password=False))
    try:
        await conn.execute(f'DROP DATABASE IF EXISTS "{SCRATCH}"')
        await conn.execute(f'CREATE DATABASE "{SCRATCH}"')
        yield alembic, base.set(drivername="postgresql", database=SCRATCH)
    finally:
        await conn.execute(f'DROP DATABASE IF EXISTS "{SCRATCH}" WITH (FORCE)')
        await conn.close()


async def test_0003_upgrade_downgrade_upgrade():
    async with _scratch() as (alembic, scratch):
        alembic("upgrade", "head")
        assert await _columns(scratch) == COLUMNS
        alembic("downgrade", "0002")
        assert await _columns(scratch) == set()
        alembic("upgrade", "head")
        assert await _columns(scratch) == COLUMNS


async def test_0004_upgrade_downgrade_upgrade():
    async with _scratch() as (alembic, scratch):
        alembic("upgrade", "head")
        assert await _columns(scratch, COLUMNS_0004) == COLUMNS_0004
        alembic("downgrade", "0003")
        assert await _columns(scratch, COLUMNS_0004) == set()
        alembic("upgrade", "head")
        assert await _columns(scratch, COLUMNS_0004) == COLUMNS_0004
