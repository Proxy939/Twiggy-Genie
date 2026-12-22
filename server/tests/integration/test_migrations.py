"""Migration 0003 up, down and up again, on a scratch database so twiggy_test stays untouched."""

import os
import subprocess
import sys
from pathlib import Path

import asyncpg
from sqlalchemy.engine import make_url

from app.core.config import settings

SERVER = Path(__file__).resolve().parents[2]
SCRATCH = "twiggy_migrate_test"
COLUMNS = {("user_profiles", "phone"), ("dishes", "embedding")}


async def _columns(url) -> set[tuple[str, str]]:
    conn = await asyncpg.connect(url.render_as_string(hide_password=False))
    try:
        rows = await conn.fetch(
            "SELECT table_name, column_name FROM information_schema.columns WHERE"
            " (table_name, column_name) IN (('user_profiles', 'phone'), ('dishes', 'embedding'))"
        )
    finally:
        await conn.close()
    return {(r["table_name"], r["column_name"]) for r in rows}


async def test_0003_upgrade_downgrade_upgrade():
    base = make_url(settings.database_url)
    admin = base.set(drivername="postgresql", database="postgres")
    scratch = base.set(drivername="postgresql", database=SCRATCH)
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
        alembic("upgrade", "head")
        assert await _columns(scratch) == COLUMNS
        alembic("downgrade", "0002")
        assert await _columns(scratch) == set()
        alembic("upgrade", "head")
        assert await _columns(scratch) == COLUMNS
    finally:
        await conn.execute(f'DROP DATABASE IF EXISTS "{SCRATCH}" WITH (FORCE)')
        await conn.close()
