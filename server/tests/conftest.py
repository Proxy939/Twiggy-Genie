import json
import os
import socket
import threading
import time
from pathlib import Path

import httpx
import pytest
import uvicorn

from app.main import app


@pytest.fixture(scope="session")
def base_url():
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
