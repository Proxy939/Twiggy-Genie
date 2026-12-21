import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture(scope="module")
def client():
    # One lifespan per module: the MCP session manager can only be started once per process.
    with TestClient(app) as c:
        yield c


def test_health_ok(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}


def test_mcp_route_exists():
    from app.mcp.server import mcp_app

    assert "/mcp" in [getattr(r, "path", None) for r in mcp_app.routes]


def test_mcp_endpoint_requires_bearer_token(client):
    r = client.post("/mcp", json={})
    assert r.status_code == 401
    assert r.headers["www-authenticate"] == "Bearer"
