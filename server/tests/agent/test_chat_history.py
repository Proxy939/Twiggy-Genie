"""Returning users: chat list, stored messages as UI messages, ownership, and that profile, cart,
orders and chats all survive logout and a new login."""

import uuid

from tests.agent.test_genie import say, stub

DISH = "D0001"  # R001, Bengaluru, veg, no peanut


def _auth(token):
    return {"Authorization": f"Bearer {token}"}


def policy(text, chat, turn, step):
    if text.startswith("add") and not turn:
        return ("add_to_cart", {"dish_id": DISH})
    return "Added." if turn else "Hi!"


def test_history_and_state_survive_a_new_login(monkeypatch, api, user):
    stub(monkeypatch, policy)
    creds = {"email": f"back-{uuid.uuid4().hex[:10]}@example.com", "password": "correct horse 42"}
    r = api.post("/api/auth/signup", json={**creds, "city": "Bengaluru", "diet": "veg"})
    assert r.status_code == 201, r.text
    client = user()
    client.headers["Authorization"] = f"Bearer {r.json()['token']}"

    first, second = str(uuid.uuid4()), str(uuid.uuid4())
    say(client, first, "add   the lemon rice please")
    preview = client.post("/api/orders/preview").json()
    order = client.post("/api/orders", json={"confirmation_id": preview["confirmation_id"]}).json()
    say(client, second, "hello")
    assert client.post("/api/cart/items", json={"dish_id": DISH, "quantity": 2}).is_success
    assert client.put("/api/me/profile", json={"allergens": ["peanut"]}).is_success
    assert client.post("/api/auth/logout").status_code == 204

    token = api.post("/api/auth/login", json=creds).json()["token"]
    client.headers["Authorization"] = f"Bearer {token}"

    chats = client.get("/api/chats").json()
    assert [(c["id"], c["title"]) for c in chats] == [
        (second, "hello"),
        (first, "add the lemon rice please"),
    ]
    assert chats[0]["last_message_at"] >= chats[0]["created_at"]
    messages = client.get(f"/api/chats/{first}/messages").json()
    assert [m["role"] for m in messages] == ["user", "assistant"]
    text = [(p["type"], p["text"]) for m in messages for p in m["parts"] if p["type"] == "text"]
    assert text == [("text", "add   the lemon rice please"), ("text", "Added.")]
    tool = next(p for p in messages[1]["parts"] if p["type"] == "tool-add_to_cart")
    assert tool["state"] == "output-available" and tool["input"] == {"dish_id": DISH}

    assert client.get("/api/me").json()["profile"]["allergens"] == ["peanut"]
    assert [(i["dish_id"], i["quantity"]) for i in client.get("/api/cart").json()["items"]] == [
        (DISH, 2)
    ]
    assert [o["id"] for o in client.get("/api/orders").json()] == [order["id"]]

    stranger = user()
    r = stranger.get(f"/api/chats/{first}/messages")
    assert (r.status_code, r.json()["error"]["code"]) == (404, "E_CHAT_NOT_FOUND")
    assert stranger.get("/api/chats").json() == []
    assert client.get("/api/chats/not-a-uuid/messages").status_code == 404
    assert client.get(f"/api/chats/{uuid.uuid4()}/messages").status_code == 404
    assert client.get("/api/chats", params={"limit": 51}).status_code == 422
    assert [c["id"] for c in client.get("/api/chats", params={"limit": 1}).json()] == [second]
