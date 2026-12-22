"""Group chat over REST, and @genie with a stub model (no provider keys needed)."""

from pydantic_ai.messages import ModelResponse, TextPart
from pydantic_ai.models.function import FunctionModel

from app.ai import providers
from app.core.exceptions import UnavailableError
from tests.integration.test_commerce import code
from tests.integration.test_group_orders import named, shared


def stub(monkeypatch):
    """Returns a list of (tool names, instructions), one per model request."""
    seen = []

    def fn(messages, info):
        seen.append((sorted(t.name for t in info.function_tools), info.instructions))
        return ModelResponse(parts=[TextPart("Try the Paneer Tikka, Rs 250.")])

    model = FunctionModel(function=fn)
    monkeypatch.setattr(providers, "chat_setup", lambda reasoning=False: (model, []))
    return seen


def post(client, cart_id, body):
    return client.post(f"/api/group/{cart_id}/messages", json={"body": body})


def test_group_chat_and_genie(user, monkeypatch):
    seen = stub(monkeypatch)
    owner = named(user(diet="nonveg", city="Bengaluru"), "Asha")
    friend = named(user(diet="veg", allergens=["peanut"], city="Bengaluru"), "Ravi")
    assert owner.put("/api/me/profile", json={"phone": "9876543210"}).is_success
    cart_id, _ = shared(owner, friend, dish="D0001")
    stranger = user(city="Bengaluru")

    r = post(owner, cart_id, "  What should we get?  ")
    assert r.status_code == 201, r.text
    r = post(friend, cart_id, "Something veg please. Mail me at email@genie.com")
    assert r.status_code == 201, r.text
    chat = owner.get(f"/api/group/{cart_id}/messages").json()
    assert [(m["sender_name"], m["mine"], m["genie"], m["body"]) for m in chat["messages"]] == [
        ("Asha", True, False, "What should we get?"),
        ("Ravi", False, False, "Something veg please. Mail me at email@genie.com"),
    ]
    assert chat["read_only"] is False and chat["genie_error"] is None
    assert seen == []  # no @genie mention, no model call

    for r in (stranger.get(f"/api/group/{cart_id}/messages"), post(stranger, cart_id, "hi")):
        assert (r.status_code, code(r)) == (404, "E_NOT_FOUND")
    assert post(friend, cart_id, "x" * 501).status_code == 422
    assert post(friend, cart_id, "   ").status_code == 422

    cart_before = owner.get("/api/cart").json()
    r = post(friend, cart_id, "@Genie what is good here?")
    assert r.status_code == 201, r.text
    assert len(seen) == 1
    tools, instructions = seen[0]
    assert tools == ["get_menu", "search_restaurants"]
    assert "diet=veg" in instructions and "peanut" in instructions
    assert "city=Bengaluru" in instructions
    genie = r.json()["messages"][-1]
    assert (genie["sender_name"], genie["genie"], genie["mine"]) == ("Genie", True, False)
    assert genie["body"] == "Try the Paneer Tikka, Rs 250."
    assert owner.get(f"/api/group/{cart_id}/messages").json()["messages"][-1] == genie
    assert owner.get("/api/cart").json() == cart_before

    preview = owner.post("/api/orders/preview").json()
    r = owner.post("/api/orders", json={"confirmation_id": preview["confirmation_id"]})
    assert r.status_code == 201, r.text
    chat = friend.get(f"/api/group/{cart_id}/messages").json()
    assert chat["read_only"] is True and len(chat["messages"]) == 4
    r = post(friend, cart_id, "one more?")
    assert (r.status_code, code(r)) == (409, "E_GROUP_ORDER_PLACED")


def test_genie_unavailable_keeps_the_message(user, monkeypatch):
    def unavailable(reasoning=False):
        raise UnavailableError("Chat is not configured on this server.", "E_AI_NOT_CONFIGURED")

    monkeypatch.setattr(providers, "chat_setup", unavailable)
    owner, friend = named(user(), "Asha"), named(user(), "Ravi")
    cart_id, _ = shared(owner, friend)
    r = post(friend, cart_id, "@genie ideas?")
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["genie_error"] == "Chat is not configured on this server."
    assert [m["body"] for m in body["messages"]] == ["@genie ideas?"]
