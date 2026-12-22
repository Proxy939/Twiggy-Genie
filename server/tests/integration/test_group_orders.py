"""Group orders over REST: share link, join, member adds with their own guards, access checks."""

import hashlib
import secrets

import asyncpg
from sqlalchemy.engine import make_url

from app.core.config import settings
from tests.integration.test_commerce import PEANUT_VEG_DISH, PRICEY_DISH, code


def named(client, name):
    assert client.put("/api/me/profile", json={"name": name}).is_success
    return client


def shared(owner, friend, dish="D0001", quantity=1):
    """Owner adds a dish and shares; friend joins. Returns (cart_id, token)."""
    assert owner.post("/api/cart/items", json={"dish_id": dish, "quantity": quantity}).is_success
    share = owner.post("/api/cart/share").json()
    joined = friend.post("/api/group/join", json={"token": share["token"]}).json()
    assert joined == {"cart_id": share["cart_id"], "is_owner": False}
    return share["cart_id"], share["token"]


async def _stored_hash(cart_id) -> str | None:
    url = make_url(settings.database_url).set(drivername="postgresql")
    conn = await asyncpg.connect(url.render_as_string(hide_password=False))
    try:
        return await conn.fetchval(
            "SELECT share_token_hash FROM carts WHERE id = $1::uuid", cart_id
        )
    finally:
        await conn.close()


async def test_share_join_and_revoke(user):
    owner, friend = named(user(diet="veg"), "Asha"), named(user(diet="veg"), "Ravi")
    cart_id, token = shared(owner, friend)
    assert len(token) >= 43
    assert await _stored_hash(cart_id) == hashlib.sha256(token.encode()).hexdigest()

    view = friend.get(f"/api/group/{cart_id}").json()
    assert view["is_owner"] is False and view["owner_name"] == "Asha"
    [item] = view["items"]
    assert (item["dish_id"], item["added_by_name"], item["mine"]) == ("D0001", "Asha", False)
    mine = owner.get("/api/cart/group").json()
    members = [(m["name"], m["is_owner"]) for m in mine["members"]]
    assert members == [("Asha", True), ("Ravi", False)]
    assert mine["link_active"] is True and mine["cart_id"] == cart_id

    second = owner.post("/api/cart/share").json()["token"]
    stale = user(diet="veg").post("/api/group/join", json={"token": token})
    assert (stale.status_code, code(stale)) == (404, "E_SHARE_LINK_INVALID")
    assert owner.post("/api/group/join", json={"token": second}).json()["is_owner"] is True
    assert len(owner.get("/api/cart/group").json()["members"]) == 2  # the owner is no member row

    assert owner.delete("/api/cart/share").status_code == 204
    assert code(user(diet="veg").post("/api/group/join", json={"token": second})) == (
        "E_SHARE_LINK_INVALID"
    )
    assert await _stored_hash(cart_id) is None
    assert friend.get(f"/api/group/{cart_id}").status_code == 200  # joined friends stay


def test_friend_profile_guards(user):
    owner = user(diet="nonveg", city="Bengaluru")
    friend = user(diet="veg", allergens=["peanut"], city="Bengaluru")
    cart_id, _ = shared(owner, friend, dish="D0002")
    items = f"/api/group/{cart_id}/items"

    r = friend.post(items, json={"dish_id": PEANUT_VEG_DISH})
    assert (r.status_code, code(r)) == (422, "E_ALLERGEN")
    assert code(friend.post(items, json={"dish_id": "D0002"})) == "E_DIET"
    assert code(friend.post(items, json={"dish_id": "D0151"})) == "E_MIXED_RESTAURANT"
    r = friend.post(items, json={"dish_id": "D0001"})
    assert r.status_code == 200, r.text
    assert {i["dish_id"]: i["mine"] for i in r.json()["items"]} == {"D0001": True, "D0002": False}
    assert r.json()["warnings"] == []

    assert friend.delete(f"{items}/D0002").status_code == 404  # the owner's row
    assert friend.patch(f"{items}/D0001", json={"quantity": 2}).json()["items"][0]["quantity"] == 2
    left = friend.delete(f"{items}/D0001").json()["items"]
    assert [i["dish_id"] for i in left] == ["D0002"]
    assert owner.post("/api/orders/preview").status_code == 200


def test_stranger_refused(user):
    owner, friend, stranger = user(diet="veg"), user(diet="veg"), user(diet="veg")
    cart_id, _ = shared(owner, friend)
    for r in (
        stranger.get(f"/api/group/{cart_id}"),
        stranger.post(f"/api/group/{cart_id}/items", json={"dish_id": "D0003"}),
        stranger.delete(f"/api/group/{cart_id}/items/D0001"),
    ):
        assert (r.status_code, code(r)) == (404, "E_NOT_FOUND")
    r = stranger.post("/api/group/join", json={"token": secrets.token_urlsafe(32)})
    assert (r.status_code, code(r)) == (404, "E_SHARE_LINK_INVALID")
    assert [i["dish_id"] for i in owner.get("/api/cart").json()["items"]] == ["D0001"]


def test_member_cannot_preview_or_place(user):
    owner, friend = user(diet="veg", city="Hyderabad"), user(diet="veg", city="Hyderabad")
    token = owner.post("/api/cart/share").json()["token"]
    cart_id = friend.post("/api/group/join", json={"token": token}).json()["cart_id"]
    r = friend.post(f"/api/group/{cart_id}/items", json={"dish_id": PRICEY_DISH, "quantity": 5})
    assert r.status_code == 200, r.text

    assert code(friend.post("/api/orders/preview")) == "E_CART_EMPTY"
    preview = owner.post("/api/orders/preview").json()
    assert preview["high_value"] is True
    body = {"confirmation_id": preview["confirmation_id"], "confirm_high_value": True}
    r = friend.post("/api/orders", json=body)
    assert (r.status_code, code(r)) == (404, "E_CONFIRMATION_INVALID")
    assert code(owner.post("/api/orders", json=body)) == "E_HIGH_VALUE_RECONFIRM"
    r = owner.post("/api/orders", json=body)
    assert r.status_code == 201, r.text
    assert [i["dish_id"] for i in r.json()["items"]] == [PRICEY_DISH]


def test_link_dies_after_order(user):
    owner, friend = user(diet="veg"), user(diet="veg")
    cart_id, token = shared(owner, friend)
    conf = owner.post("/api/orders/preview").json()["confirmation_id"]
    assert owner.post("/api/orders", json={"confirmation_id": conf}).status_code == 201

    assert code(user(diet="veg").post("/api/group/join", json={"token": token})) == (
        "E_SHARE_LINK_INVALID"
    )
    view = friend.get(f"/api/group/{cart_id}").json()
    assert (view["status"], view["link_active"]) == ("converted", False)
    r = friend.post(f"/api/group/{cart_id}/items", json={"dish_id": "D0003"})
    assert (r.status_code, code(r)) == (409, "E_GROUP_ORDER_PLACED")
    assert owner.get("/api/cart/group").json()["cart_id"] is None
