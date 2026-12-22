"""Group follow-ups: members can track the owner's order (read-only), receipts, demo time cap."""

from datetime import datetime

from app.core.config import settings
from tests.integration.test_commerce import code, ordered
from tests.integration.test_group_orders import named, shared


def _placed_group_order(user):
    owner = named(user(diet="veg"), "Asha")
    friend = named(user(diet="veg"), "Ravi")
    assert owner.put("/api/me/profile", json={"phone": "9876543210"}).is_success
    cart_id, _ = shared(owner, friend, dish="D0001")
    r = friend.post(f"/api/group/{cart_id}/items", json={"dish_id": "D0003", "quantity": 2})
    assert r.status_code == 200, r.text
    preview = owner.post("/api/orders/preview").json()
    r = owner.post("/api/orders", json={"confirmation_id": preview["confirmation_id"]})
    assert r.status_code == 201, r.text
    return owner, friend, cart_id, preview, r.json()


def test_member_tracks_group_order_read_only(user):
    owner, friend, cart_id, _, order = _placed_group_order(user)
    oid = order["id"]

    seen = friend.get(f"/api/orders/{oid}")
    assert seen.status_code == 200, seen.text
    seen = seen.json()
    assert seen["group"] == {"cart_id": cart_id, "owner_name": "Asha", "is_owner": False}
    assert seen["cancellable"] is False
    assert {i["dish_id"]: i["added_by_name"] for i in seen["receipt"]["items"]} == {
        "D0001": "Asha",
        "D0003": "Ravi",
    }
    assert order["group"]["is_owner"] is True and order["cancellable"] is True
    assert [o["id"] for o in friend.get("/api/orders").json()] == [oid]
    assert friend.get(f"/api/group/{cart_id}").json()["order_id"] == oid
    with friend.stream("GET", f"/api/orders/{oid}/events") as stream:
        assert stream.status_code == 200

    r = friend.post(f"/api/orders/{oid}/cancel")
    assert (r.status_code, code(r)) == (404, "E_NOT_FOUND")
    assert owner.get(f"/api/orders/{oid}").json()["status"] != "CANCELLED"

    stranger = user(diet="veg")
    for r in (stranger.get(f"/api/orders/{oid}"), stranger.get(f"/api/orders/{oid}/events")):
        assert (r.status_code, code(r)) == (404, "E_NOT_FOUND")
    assert stranger.get("/api/orders").json() == []


def test_receipt_matches_preview_and_order(user):
    owner, _, _, preview, order = _placed_group_order(user)
    receipt = order["receipt"]
    lines = sum(i["line_total_inr"] for i in receipt["items"])
    assert receipt["subtotal_inr"] == receipt["total_inr"] == lines
    assert lines == order["total_inr"] == preview["total_inr"]
    assert receipt["delivery_fee_inr"] == 0
    assert receipt["payment_mode"] == "Pay on delivery (demo)"
    assert receipt["order_id"] == order["id"]
    assert (receipt["restaurant_name"], receipt["restaurant_city"]) == ("Chaat Hub 1", "Bengaluru")
    assert receipt["delivery_address"] == preview["delivery_address"]
    assert receipt["delivery_address"]["phone"] == "+919876543210"
    assert receipt["placed_at_ist"].endswith(" IST")
    assert owner.get(f"/api/orders/{order['id']}").json()["receipt"]["items"] == receipt["items"]


def test_solo_order_has_no_group(user):
    order = ordered(user(diet="veg"))
    assert order["group"] is None
    assert [i["added_by_name"] for i in order["receipt"]["items"]] == [None]


def test_demo_timeline_capped_at_15_minutes(user, monkeypatch):
    monkeypatch.setattr(settings, "sim_speed", 1)  # real time would run the full ETA
    client = user(diet="veg")
    client.post("/api/cart/items", json={"dish_id": "D0001"})
    preview = client.post("/api/orders/preview").json()
    order = client.post("/api/orders", json={"confirmation_id": preview["confirmation_id"]})
    order = order.json()
    delivered = next(s for s in order["timeline"] if s["status"] == "DELIVERED")
    played = datetime.fromisoformat(delivered["at"]) - datetime.fromisoformat(order["placed_at"])
    assert played.total_seconds() <= 15 * 60
    assert order["eta_minutes"] == preview["eta_minutes"] > 15  # the cap really applied
