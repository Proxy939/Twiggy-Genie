import asyncio
import json
import os
import socket
import subprocess
import sys
import threading
import time
from pathlib import Path

import asyncpg
import httpx
import pytest
import uvicorn
from sqlalchemy.engine import make_url

from app.core.config import settings
from app.main import app

SERVER = Path(__file__).resolve().parents[1]
TEST_DB = "twiggy_test"
# Tests get their own database on the same server; set before anything opens the engine.
_dev_url = make_url(settings.database_url)
settings.database_url = _dev_url.set(database=TEST_DB).render_as_string(hide_password=False)
settings.migrations_database_url = ""


async def _create_test_db() -> None:
    admin = _dev_url.set(drivername="postgresql", database="postgres")
    conn = await asyncpg.connect(admin.render_as_string(hide_password=False))
    try:
        if not await conn.fetchval("SELECT 1 FROM pg_database WHERE datname = $1", TEST_DB):
            await conn.execute(f'CREATE DATABASE "{TEST_DB}"')
    finally:
        await conn.close()


@pytest.fixture(scope="session", autouse=True)
def test_database():
    """Create twiggy_test if missing, migrate it and load the dataset (both idempotent)."""
    asyncio.run(_create_test_db())
    env = {**os.environ, "DATABASE_URL": settings.database_url, "MIGRATIONS_DATABASE_URL": ""}
    for cmd in (["-m", "alembic", "upgrade", "head"], ["scripts/import_dataset.py"]):
        subprocess.run([sys.executable, *cmd], cwd=SERVER, env=env, check=True)


@pytest.fixture(scope="session")
def base_url(test_database):
    """The real app on a local port. One process-wide server, because the MCP session manager
    can only be started once per process."""
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=port, log_level="warning"))
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    while not server.started:
        time.sleep(0.05)
    yield f"http://127.0.0.1:{port}"
    server.should_exit = True
    thread.join(timeout=5)


@pytest.fixture
def api(base_url):
    with httpx.Client(base_url=base_url, timeout=30) as client:
        yield client


@pytest.fixture
def eval_token(api):
    def mint(**profile) -> str:
        body = {"diet": "veg", "city": "Bengaluru", **profile}
        r = api.post("/api/eval/token", json=body)
        assert r.status_code == 200, r.text
        return r.json()["token"]

    return mint


@pytest.fixture
def user(api, eval_token):
    """A fresh eval user as an httpx client that sends its bearer token."""

    def make(**profile) -> httpx.Client:
        client = httpx.Client(
            base_url=str(api.base_url),
            timeout=30,
            headers={"Authorization": f"Bearer {eval_token(**profile)}"},
        )
        made.append(client)
        return client

    made: list[httpx.Client] = []
    yield make
    for client in made:
        client.close()


SNAPSHOTS = Path(__file__).parent / "snapshots"


def assert_snapshot(name: str, data) -> None:
    """Contract freeze. Regenerate with UPDATE_SNAPSHOTS=1 only for a deliberate, additive
    change."""
    path = SNAPSHOTS / f"{name}.json"
    text = json.dumps(data, indent=2, sort_keys=True, ensure_ascii=False) + "\n"
    if os.environ.get("UPDATE_SNAPSHOTS") == "1":
        path.parent.mkdir(exist_ok=True)
        path.write_text(text, encoding="utf-8")
    assert path.exists(), f"missing snapshot {path}; run once with UPDATE_SNAPSHOTS=1"
    assert path.read_text(encoding="utf-8") == text, f"{name} contract changed"
