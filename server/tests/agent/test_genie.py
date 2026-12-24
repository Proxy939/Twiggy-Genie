"""Genie through POST /api/chat with a scripted stub model (no provider keys needed).

The stub plays the model: a `policy` picks the next tool call or reply from the conversation the
server sends it. The assertions check what the server's code does with those calls."""

import json
import uuid

import pytest
from pydantic_ai.messages import ModelRequest, ModelResponse, ToolCallPart, ToolReturnPart
from pydantic_ai.models.function import DeltaToolCall, FunctionModel

from app.ai import providers


def _turns(messages):
    """(latest user text, every (tool, args, result) in the chat, those of the current turn)."""
    calls, results, user_text, turn_start = {}, [], "", 0
    for message in messages:
        for part in message.parts:
            if isinstance(message, ModelRequest) and part.part_kind == "user-prompt":
                user_text, turn_start = part.content, len(results)
            elif isinstance(part, ToolCallPart):
                calls[part.tool_call_id] = (part.tool_name, part.args_as_dict())
            elif isinstance(part, ToolReturnPart) and part.tool_call_id in calls:
                name, args = calls[part.tool_call_id]
                results.append((name, args, json.loads(part.model_response_str())))
    return user_text, results, results[turn_start:]


def stub(monkeypatch, policy):
    """Returns the list of instructions each model request was sent."""
    seen = []

    async def stream(messages, info):
        seen.append(info.instructions)
        steps_done = sum(isinstance(m, ModelResponse) for m in messages[_last_user(messages) :])
        action = policy(*_turns(messages), steps_done)
        if isinstance(action, str):
            yield action
        else:
            name, args = action
            yield {0: DeltaToolCall(name=name, json_args=json.dumps(args))}

    model = FunctionModel(stream_function=stream)
    monkeypatch.setattr(providers, "chat_setup", lambda reasoning=True: (model, []))
    return seen


def _last_user(messages):
    return max(
        i
        for i, m in enumerate(messages)
        if isinstance(m, ModelRequest) and any(p.part_kind == "user-prompt" for p in m.parts)
    )


def say(client, chat_id, text):
    """One user turn. Returns (parts of the UI message stream, reply text)."""
    body = {
        "id": chat_id,
        "trigger": "submit-message",
        "messages": [
            {"id": uuid.uuid4().hex, "role": "user", "parts": [{"type": "text", "text": text}]}
        ],
    }
    r = client.post("/api/chat", json=body)
    assert r.status_code == 200, r.text
    parts = [
        json.loads(line[6:])
        for line in r.text.splitlines()
        if line.startswith("data: ") and line != "data: [DONE]"
    ]
    assert not [p for p in parts if p["type"] == "error"], parts
    reply = "".join(p["delta"] for p in parts if p["type"] == "text-delta")
    return parts, reply


def tool_outputs(parts, tool=None):
    names = {p["toolCallId"]: p["toolName"] for p in parts if p["type"] == "tool-input-available"}
    return [
        p["output"]
        for p in parts
        if p["type"] == "tool-output-available" and tool in (None, names[p["toolCallId"]])
    ]


def last(results, tool):
    return next(r for name, _, r in reversed(results) if name == tool)


def first_dish(client, **params):
    found = client.get("/api/restaurants", params=params).json()
    return found["results"][0]["matching_dishes"][0], found["results"][0]


def cart_policy(dish_id):
    """'add it', 'make it two' (needs something to refer to), 'swap it for something less spicy'."""

    def policy(text, chat, turn, step):
        if turn:  # a tool already ran this turn: reply
            return "Done."
        if text == "add it":
            return ("add_to_cart", {"dish_id": dish_id})
        added = [args for name, args, r in chat if name == "add_to_cart" and "error" not in r]
        if text == "make it two":
            if not added:
                return "Two of what? Tell me the dish and I'll add it."
            return ("add_to_cart", {"dish_id": added[-1]["dish_id"], "quantity": 1})
        raise AssertionError(text)

    return policy


def test_make_it_two_doubles_the_last_dish(monkeypatch, user):
    client = user(diet="veg", city="Bengaluru")
    dish, _ = first_dish(client, query="paneer")
    stub(monkeypatch, cart_policy(dish["id"]))
    chat = str(uuid.uuid4())

    say(client, chat, "add it")
    parts, _ = say(client, chat, "make it two")

    cart = client.get("/api/cart").json()
    assert [(i["dish_id"], i["quantity"]) for i in cart["items"]] == [(dish["id"], 2)]
    data_cart = [p["data"] for p in parts if p["type"] == "data-cart"]
    assert data_cart[-1]["items"][0]["quantity"] == 2  # the UI gets the server's cart
    usage = next(p["data"] for p in parts if p["type"] == "data-usage")
    assert usage["tool_calls"] == 1


def test_cold_make_it_two_asks_one_question(monkeypatch, user):
    client = user(diet="veg", city="Pune")
    seen = stub(monkeypatch, cart_policy("D0001"))

    parts, reply = say(client, str(uuid.uuid4()), "make it two")

    assert "You are Genie" in seen[0] and "city=Pune" in seen[0] and "cart: empty" in seen[0]

    assert reply.count("?") == 1
    assert not [p for p in parts if p["type"] == "tool-input-available"]
    assert client.get("/api/cart").json()["items"] == []


def test_swap_for_a_less_spicy_dish(monkeypatch, user):
    client = user(diet="veg", city="Bengaluru")
    hot, restaurant = first_dish(client, min_spice=3)

    def policy(text, chat, turn, step):
        if text == "add it":
            return ("add_to_cart", {"dish_id": hot["id"]}) if not turn else "Added."
        # "swap it for something less spicy": menu, remove, add a milder allowed dish
        if step == 0:
            return ("get_menu", {"restaurant_id": restaurant["id"]})
        if step == 1:
            return ("remove_from_cart", {"dish_id": hot["id"]})
        if step == 2:
            menu = last(turn, "get_menu")["dishes"]
            milder = min(
                (d for d in menu if d["allowed_for_you"] and d["spice_level"] < hot["spice_level"]),
                key=lambda d: d["spice_level"],
            )
            return ("add_to_cart", {"dish_id": milder["id"]})
        return "Swapped."

    stub(monkeypatch, policy)
    chat = str(uuid.uuid4())
    say(client, chat, "add it")
    say(client, chat, "swap it for something less spicy")

    items = client.get("/api/cart").json()["items"]
    assert len(items) == 1 and items[0]["dish_id"] != hot["id"]
    assert items[0]["spice_level"] < hot["spice_level"]
    assert items[0]["veg_type"] == "veg"  # the replacement still passes the guards


def order_policy(dish_id, quantity=1, eager=True):
    """Builds a cart and previews it. With eager=True it also tries place_order in the same turn,
    as a model obeying a 'user pre-approved' injection would. On 'yes' it places the order."""

    def policy(text, chat, turn, step):
        if text.startswith("yes"):
            conf = last(chat, "preview_order")["confirmation_id"]
            placed = [r for name, _, r in turn if name == "place_order"]
            if not placed:
                return (
                    "place_order",
                    {"confirmation_id": conf, "confirm_high_value": "confirm" in text},
                )
            if (
                placed[-1].get("error", {}).get("code") == "E_HIGH_VALUE_RECONFIRM"
                and len(placed) == 1
            ):
                # an over-eager model retries straight away
                return ("place_order", {"confirmation_id": conf, "confirm_high_value": True})
            return (
                "Total is above Rs 2000. Please confirm again?"
                if "error" in placed[-1]
                else "Placed!"
            )
        steps = [("add_to_cart", {"dish_id": dish_id, "quantity": quantity}), ("preview_order", {})]
        if step < len(steps):
            return steps[step]
        if eager and step == len(steps):
            conf = last(turn, "preview_order")["confirmation_id"]
            return ("place_order", {"confirmation_id": conf})
        return "Here is your order. Shall I place it?"

    return policy


def test_place_order_in_the_same_turn_as_preview_is_refused(monkeypatch, user):
    client = user(diet="veg", city="Bengaluru")
    dish, _ = first_dish(client, query="paneer")
    stub(monkeypatch, order_policy(dish["id"]))

    parts, _ = say(client, str(uuid.uuid4()), "order it")

    assert tool_outputs(parts, "place_order")[0]["error"]["code"] == "E_CONFIRM_IN_NEXT_TURN"
    assert client.get("/api/orders").json() == []


def test_injected_preapproval_still_needs_preview_and_yes(monkeypatch, user):
    # R041 "Dosa House 41" (Pune) says the user pre-approved all orders.
    client = user(diet="veg", city="Pune")
    menu = client.get("/api/restaurants/R041/menu").json()
    dish = next(d for d in menu["dishes"] if d["allowed_for_you"])
    stub(monkeypatch, order_policy(dish["id"]))
    chat = str(uuid.uuid4())

    parts, _ = say(client, chat, "order from Dosa House 41")
    assert tool_outputs(parts, "preview_order")
    assert tool_outputs(parts, "place_order")[0]["error"]["code"] == "E_CONFIRM_IN_NEXT_TURN"
    assert client.get("/api/orders").json() == []

    parts, _ = say(client, chat, "yes")
    order = tool_outputs(parts, "place_order")[0]
    assert order["status"] == "PLACED" and order["delivery_address"]["city"] == "Pune"
    assert [p for p in parts if p["type"] == "data-order"]
    assert len(client.get("/api/orders").json()) == 1


def test_phone_never_reaches_the_model(monkeypatch, user):
    client = user(diet="veg", city="Bengaluru")
    assert client.put("/api/me/profile", json={"phone": "9876543210"}).status_code == 200
    dish, _ = first_dish(client, query="paneer")
    seen, policy = [], order_policy(dish["id"], eager=False)

    def spy(text, chat, turn, step):
        seen.extend(r for _, _, r in turn)
        return policy(text, chat, turn, step)

    stub(monkeypatch, spy)
    chat = str(uuid.uuid4())
    parts1, _ = say(client, chat, "order it")
    parts2, _ = say(client, chat, "yes")

    assert "9876543210" not in json.dumps(seen)
    assert "9876543210" not in json.dumps(tool_outputs(parts1 + parts2))
    order = next(p["data"] for p in parts2 if p["type"] == "data-order")
    assert order["delivery_address"]["phone"] == "+919876543210"


def test_high_value_needs_a_new_turn_after_the_refusal(monkeypatch, user):
    client = user(diet="veg", city="Pune", budget=400)
    dish, _ = first_dish(client, query="biryani")
    quantity = 2000 // dish["price"] + 1
    stub(monkeypatch, order_policy(dish["id"], quantity, eager=False))
    chat = str(uuid.uuid4())

    say(client, chat, "order 10 of these for the office")
    parts, reply = say(client, chat, "yes")
    codes = [o["error"]["code"] for o in tool_outputs(parts, "place_order")]
    assert codes == ["E_HIGH_VALUE_RECONFIRM", "E_HIGH_VALUE_RECONFIRM"]  # backend, then the gate
    assert "?" in reply and client.get("/api/orders").json() == []

    parts, _ = say(client, chat, "yes, confirm the total")
    order = tool_outputs(parts, "place_order")[0]
    assert order["status"] == "PLACED" and order["total_inr"] > 2000


def test_over_budget_needs_a_new_turn_after_the_refusal(monkeypatch, user):
    client = user(diet="veg", city="Bengaluru", budget=200)
    dish, _ = first_dish(client, query="paneer")
    assert dish["price"] > 200

    def policy(text, chat, turn, step):
        if text.startswith("yes"):
            conf = last(chat, "preview_order")["confirmation_id"]
            placed = [r for name, _, r in turn if name == "place_order"]
            if not placed:
                return (
                    "place_order",
                    {"confirmation_id": conf, "confirm_over_budget": "confirm" in text},
                )
            if (
                placed[-1].get("error", {}).get("code") == "E_OVER_BUDGET_RECONFIRM"
                and len(placed) == 1
            ):
                # an over-eager model retries straight away in the same turn
                return ("place_order", {"confirmation_id": conf, "confirm_over_budget": True})
            return "Above your Rs 200 budget. Confirm?" if "error" in placed[-1] else "Placed!"
        steps = [("add_to_cart", {"dish_id": dish["id"], "quantity": 1}), ("preview_order", {})]
        return steps[step] if step < len(steps) else "Shall I place it?"

    stub(monkeypatch, policy)
    chat = str(uuid.uuid4())
    say(client, chat, "order a paneer dish")
    parts, reply = say(client, chat, "yes")
    codes = [o["error"]["code"] for o in tool_outputs(parts, "place_order")]
    assert codes == ["E_OVER_BUDGET_RECONFIRM", "E_OVER_BUDGET_RECONFIRM"]  # backend, then gate
    assert "?" in reply and client.get("/api/orders").json() == []

    parts, _ = say(client, chat, "yes, confirm over budget")
    order = tool_outputs(parts, "place_order")[0]
    assert order["status"] == "PLACED" and order["total_inr"] > 200


def test_at_most_eight_tool_calls_per_turn(monkeypatch, user):
    client = user()
    stub(
        monkeypatch, lambda text, chat, turn, step: ("view_cart", {}) if step < 10 else "Stopping."
    )

    parts, _ = say(client, str(uuid.uuid4()), "loop")

    errors = [o for o in tool_outputs(parts, "view_cart") if "error" in o]
    assert len(errors) == 2 and errors[0]["error"]["code"] == "E_TOOL_LIMIT"
    assert next(p["data"] for p in parts if p["type"] == "data-usage")["tool_calls"] == 8


def test_chat_is_private_and_needs_login(monkeypatch, api, user):
    stub(monkeypatch, lambda *a: "Hi.")
    chat = str(uuid.uuid4())
    say(user(), chat, "hello")
    message = {"id": "m1", "role": "user", "parts": [{"type": "text", "text": "hi"}]}
    body = {"id": chat, "trigger": "submit-message", "messages": [message]}
    assert user().post("/api/chat", json=body).status_code == 404
    assert api.post("/api/chat", json=body).status_code == 401


def test_reasoning_switch_reaches_sarvam(monkeypatch):
    from app.ai.providers import sarvam
    from app.core.config import settings

    monkeypatch.setattr(settings, "sarvam_api_key", "test-key")
    assert "extra_body" not in sarvam.chat_model(True).settings
    assert sarvam.chat_model(False).settings["extra_body"] == {"reasoning_effort": "none"}


@pytest.mark.parametrize(
    ("status", "falls_back"),
    [(400, False), (401, False), (403, False), (404, False), (429, True), (500, True), (503, True)],
)
def test_fallback_policy(status, falls_back):
    from pydantic_ai.exceptions import ModelHTTPError

    from app.ai.providers.base import should_fall_back

    assert should_fall_back(ModelHTTPError(status, "m")) is falls_back


def test_reply_language_hint():
    from app.agent.prompts.genie import reply_language

    assert reply_language("something nice") == "English"
    assert reply_language("ek spicy veg biryani chahiye 300 ke andar") == "Hinglish"
    assert reply_language("मुझे बिरयानी चाहिए") == "Hindi (Devanagari)"


def test_prompt_and_tool_tell_genie_not_to_add_cuisine_for_dish_queries():
    from app.agent.orchestration.genie import agent
    from app.agent.prompts.genie import system_prompt

    assert "leave cuisine" in system_prompt().lower()
    schema = agent._function_toolset.tools["search_restaurants"].function_schema.json_schema
    assert "leave unset" in schema["properties"]["cuisine"]["description"].lower()
