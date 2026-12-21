"""Smoke test against a running server: health, eval token, MCP tool list, one full order over
MCP and its tracking. Exits non-zero on the first failure. Places one real order for a fresh eval
user each run.

  python scripts/smoke.py --base-url http://127.0.0.1:8000
"""

import argparse
import asyncio
import json
import sys

import httpx
import httpx2
from mcp import Client
from mcp.client.streamable_http import streamable_http_client

TOOLS = {
    "search_restaurants", "get_menu", "add_to_cart", "view_cart",
    "preview_order", "place_order", "track_order", "cancel_order",
}  # fmt: skip


def check(label: str, ok: bool, detail: object = "") -> None:
    print(f"{'PASS' if ok else 'FAIL'} {label} {detail}".rstrip(), flush=True)
    if not ok:
        sys.exit(1)


async def call(client, name: str, args: dict | None = None) -> dict:
    result = await client.call_tool(name, args or {})
    out = result.structured_content
    if out is None:
        out = json.loads(result.content[0].text) if result.content else {}
    check(name, not result.is_error, "" if not result.is_error else out)
    return out


async def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--base-url", default="http://127.0.0.1:8000")
    base = ap.parse_args().base_url.rstrip("/")

    async with httpx.AsyncClient(base_url=base, timeout=30) as http:
        for path in ("/api/health", "/api/health/ready"):
            r = await http.get(path)
            check(f"GET {path}", r.status_code == 200, r.status_code)
        r = await http.post("/api/eval/token", json={"diet": "veg", "city": "Bengaluru"})
        check("POST /api/eval/token", r.status_code == 200, r.status_code)
        token = r.json()["token"]

        auth = {"Authorization": f"Bearer {token}"}
        async with httpx2.AsyncClient(headers=auth, timeout=httpx2.Timeout(30.0, read=60)) as h2:
            async with Client(streamable_http_client(f"{base}/mcp", http_client=h2)) as client:
                names = {t.name for t in (await client.list_tools()).tools}
                check("MCP tools/list", names == TOOLS, sorted(names))
                found = await call(client, "search_restaurants", {"query": "paneer"})
                hit = next((r for r in found["results"] if r["matching_dishes"]), None)
                check("search found a dish", hit is not None)
                dish = hit["matching_dishes"][0]
                await call(client, "add_to_cart", {"dish_id": dish["id"]})
                preview = await call(client, "preview_order")
                order = await call(
                    client, "place_order", {"confirmation_id": preview["confirmation_id"]}
                )
                tracked = await call(client, "track_order", {"order_id": order["id"]})
                check("order is tracked", tracked["id"] == order["id"], tracked.get("status"))

        r = await http.get(f"/api/orders/{order['id']}", headers=auth)
        check("GET /api/orders/{id}", r.status_code == 200, r.status_code)
    print(f"Smoke passed against {base}: order {order['id']}")


if __name__ == "__main__":
    asyncio.run(main())
