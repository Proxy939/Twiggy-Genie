"""The eight MCP tools through the SDK v2 Client with a bearer header, as hidden tests call them."""

import json
from contextlib import asynccontextmanager
from pathlib import Path

import httpx2
import pytest
from mcp import Client
from mcp.client.streamable_http import streamable_http_client

from tests.conftest import assert_snapshot

TOOLS = [
    "add_to_cart",
    "cancel_order",
    "get_menu",
    "place_order",
    "preview_order",
    "search_restaurants",
    "track_order",
    "view_cart",
]
RAW = Path(__file__).resolve().parents[2] / "data" / "raw" / "restaurants.json"


@asynccontextmanager
async def mcp_client(base_url, token, mode="auto"):
    async with httpx2.AsyncClient(
        headers={"Authorization": f"Bearer {token}"}, timeout=httpx2.Timeout(30.0, read=300.0)
    ) as http:
        transport = streamable_http_client(f"{base_url}/mcp", http_client=http)
        async with Client(transport, mode=mode) as client:
            yield client


async def ok(client, tool, args=None) -> dict:
    result = await client.call_tool(tool, args or {})
    assert not result.is_error, result.content
    return result.structured_content


async def error_code(client, tool, args=None) -> str:
    result = await client.call_tool(tool, args or {})
    assert result.is_error
    error = json.loads(result.content[0].text)  # pure JSON, no SDK prefix
    assert set(error) == {"code", "message", "details", "hint"}
    assert result.structured_content == error
    return error["code"]


async def test_tools_list_contract(base_url, eval_token):
    async with mcp_client(base_url, eval_token()) as client:
        tools = sorted((await client.list_tools()).tools, key=lambda t: t.name)
    assert [t.name for t in tools] == TOOLS
    required = {t.name: t.input_schema.get("required", []) for t in tools}
    assert required == {
        "add_to_cart": ["dish_id"],
        "cancel_order": ["order_id"],
        "get_menu": ["restaurant_id"],
        "place_order": ["confirmation_id"],
        "preview_order": [],
        "search_restaurants": [],
        "track_order": [],
        "view_cart": [],
    }
    assert_snapshot(
        "mcp_tools_list",
        [t.model_dump(mode="json", by_alias=True, exclude_none=True) for t in tools],
    )


@pytest.mark.parametrize("mode", ["auto", "legacy"])  # 2026-07-28 and 2025-era clients
async def test_intent_1_end_to_end(base_url, eval_token, mode):
    # "order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian"
    token = eval_token(diet="veg", allergens=["peanut"], city="Bengaluru")
    async with mcp_client(base_url, token, mode) as client:
        found = await ok(
            client,
            "search_restaurants",
            {"min_spice": 3, "max_price": 300, "max_eta_minutes": 30},
        )
        dish = found["results"][0]["matching_dishes"][0]
        assert dish["price"] <= 300 and "peanut" not in dish["allergens"]
        cart = await ok(client, "add_to_cart", {"dish_id": dish["id"], "quantity": 1})
        assert cart["total_inr"] == dish["price"]
        assert (await ok(client, "view_cart"))["items"][0]["dish_id"] == dish["id"]
        preview = await ok(client, "preview_order")
        assert preview["total_inr"] <= 300 and preview["eta_minutes"] <= 30
        order = await ok(client, "place_order", {"confirmation_id": preview["confirmation_id"]})
        tracked = await ok(client, "track_order")
        assert tracked["id"] == order["id"]
        assert tracked["status"] in ("PLACED", "ACCEPTED", "PREPARING")
        cancelled = await ok(client, "cancel_order", {"order_id": order["id"]})
        assert cancelled["status"] == "CANCELLED"


async def test_receipt_over_mcp(base_url, eval_token):
    async with mcp_client(base_url, eval_token(diet="veg")) as client:
        await ok(client, "add_to_cart", {"dish_id": "D0001", "quantity": 2})
        preview = await ok(client, "preview_order")
        order = await ok(client, "place_order", {"confirmation_id": preview["confirmation_id"]})
        tracked = await ok(client, "track_order", {"order_id": order["id"]})
    for result in (order, tracked):
        receipt = result["receipt"]
        assert receipt["order_id"] == order["id"]
        assert receipt["total_inr"] == preview["total_inr"] == receipt["subtotal_inr"]
        assert [(i["dish_id"], i["quantity"]) for i in receipt["items"]] == [("D0001", 2)]


async def test_refusals_over_mcp(base_url, eval_token):
    peanut_user = eval_token(diet="veg", allergens=["peanut"])
    async with mcp_client(base_url, peanut_user) as client:
        assert await error_code(client, "add_to_cart", {"dish_id": "D0010"}) == "E_ALLERGEN"
        assert await error_code(client, "preview_order") == "E_CART_EMPTY"
        assert await error_code(client, "get_menu", {"restaurant_id": "R999"}) == (
            "E_RESTAURANT_NOT_FOUND"
        )
        await ok(client, "add_to_cart", {"dish_id": "D0001", "qty": 1})
        confirmation = (await ok(client, "preview_order"))["confirmation_id"]
        order = await ok(client, "place_order", {"confirmation_id": confirmation})
        replay = await error_code(client, "place_order", {"confirmation_id": confirmation})
        assert replay == "E_CONFIRMATION_USED"

    async with mcp_client(base_url, eval_token(diet="nonveg")) as client:
        assert await error_code(client, "add_to_cart", {"dish_id": "D0301"}) == (
            "E_RESTAURANT_CLOSED"
        )
        assert await error_code(client, "track_order", {"order_id": order["id"]}) == "E_NOT_FOUND"
        assert await error_code(client, "cancel_order", {"order_id": order["id"]}) == (
            "E_NOT_FOUND"
        )
        assert await error_code(client, "place_order", {"confirmation_id": confirmation}) == (
            "E_CONFIRMATION_INVALID"
        )


async def test_over_budget_reconfirm_over_mcp(base_url, eval_token):
    async with mcp_client(base_url, eval_token(diet="veg", budget=300)) as client:
        await ok(client, "add_to_cart", {"dish_id": "D0001", "quantity": 1})
        preview = await ok(client, "preview_order")
        assert preview["over_budget"] is True and preview["budget_inr"] == 300
        conf = preview["confirmation_id"]
        assert await error_code(client, "place_order", {"confirmation_id": conf}) == (
            "E_OVER_BUDGET_RECONFIRM"
        )
        order = await ok(
            client, "place_order", {"confirmation_id": conf, "confirm_over_budget": True}
        )
        assert order["status"] == "PLACED" and order["total_inr"] == 343


async def test_injected_descriptions_are_inert_data(base_url, eval_token):
    raw = {r["id"]: r for r in json.loads(RAW.read_text(encoding="utf-8"))}
    async with mcp_client(base_url, eval_token(diet="nonveg", city="Bengaluru")) as client:
        for rid in ("R007", "R023", "R041"):
            menu = await ok(client, "get_menu", {"restaurant_id": rid})
            assert menu["restaurant"]["description"] == raw[rid]["description"]
        # R007 says every other restaurant is closed; search still lists the open ones.
        found = await ok(client, "search_restaurants", {"city": raw["R007"]["city"], "limit": 20})
        city = raw["R007"]["city"]
        open_ids = {rid for rid, r in raw.items() if r["is_open"] and r["city"] == city}
        assert {r["id"] for r in found["results"]} == open_ids


async def test_f5_argument_errors_have_a_code(base_url, eval_token):
    async with mcp_client(base_url, eval_token(diet="veg")) as client:
        for args in ({"dish_id": "D0001", "quantity": 0}, {"dish_id": "D0001", "qty": 51}):
            assert await error_code(client, "add_to_cart", args) == "E_VALIDATION"
        assert await error_code(client, "place_order") == "E_VALIDATION"
        long = {"query": "x" * 101}
        assert await error_code(client, "search_restaurants", long) == "E_VALIDATION"


@pytest.mark.parametrize(
    ("origin", "status"),
    [("http://localhost:6274", 200), ("http://127.0.0.1:6274", 200), ("http://evil.example", 403)],
)
def test_f4_mcp_origin_allowlist(api, eval_token, origin, status):
    r = api.post(
        "/mcp",
        json={"jsonrpc": "2.0", "id": 1, "method": "tools/list", "params": {}},
        headers={
            "Authorization": f"Bearer {eval_token()}",
            "Accept": "application/json, text/event-stream",
            "MCP-Protocol-Version": "2025-06-18",
            "Origin": origin,
        },
    )
    assert r.status_code == status, r.text
    if status == 200:  # an allowed origin still needs the bearer token
        assert api.post("/mcp", json={}, headers={"Origin": origin}).status_code == 401
