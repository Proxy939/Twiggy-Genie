import httpx2
import pytest
from mcp import Client
from mcp.client.streamable_http import streamable_http_client


def test_health_ok(api):
    r = api.get("/api/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}


def test_mcp_route_exists():
    from app.mcp.server import mcp_app

    assert "/mcp" in [getattr(r, "path", None) for r in mcp_app.routes]


def test_mcp_instructions_mention_cold_start():
    from app.mcp.server import mcp

    assert "Render" in mcp.instructions and "retry" in mcp.instructions


def test_mcp_endpoint_requires_bearer_token(api):
    r = api.post("/mcp", json={})
    assert r.status_code == 401
    assert r.headers["www-authenticate"].startswith("Bearer")


def test_mcp_rejects_unknown_token(api):
    r = api.post("/mcp", json={}, headers={"Authorization": "Bearer not-a-real-token"})
    assert r.status_code == 401


@pytest.mark.parametrize("mode", ["auto", "legacy"])  # 2026-07-28 and 2025-era handshake
async def test_mcp_client_with_eval_token(base_url, eval_token, mode):
    token = eval_token()
    async with httpx2.AsyncClient(
        headers={"Authorization": f"Bearer {token}"}, timeout=httpx2.Timeout(30.0, read=300.0)
    ) as http:
        transport = streamable_http_client(f"{base_url}/mcp", http_client=http)
        async with Client(transport, mode=mode) as client:
            result = await client.list_tools()
    assert isinstance(result.tools, list)
