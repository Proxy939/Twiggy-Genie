"""Commerce core over REST: search, menu, cart guards, confirmation battery, lifecycle."""

import threading
import time

from app.core.config import settings

PEANUT_VEG_DISH = "D0010"  # Lemon Rice (Regular), R001, veg, contains peanut
R013_DISH = "D0301"  # Dabeli at R013, which is closed
EGG_FRIED_RICE = "D0056"  # R003 (Delhi), egg, allergens egg + soy
PRICEY_DISH = "D2642"  # ₹483 at R106 (Hyderabad), veg, no allergens


def code(r):
    return r.json()["error"]["code"]


def ordered(client, dish="D0001", quantity=1):
    """Add a dish, preview, place; returns the placed order."""
    assert client.post("/api/cart/items", json={"dish_id": dish, "quantity": quantity}).is_success
    preview = client.post("/api/orders/preview").json()
    r = client.post("/api/orders", json={"confirmation_id": preview["confirmation_id"]})
    assert r.status_code == 201, r.text
    return r.json()


def test_menu_r001_marks_blocked_dishes(user):
    menu = user(diet="veg", allergens=["peanut"]).get("/api/restaurants/R001/menu").json()
    assert len(menu["dishes"]) == 25
    by_id = {d["id"]: d for d in menu["dishes"]}
    assert by_id["D0001"]["allowed_for_you"] is True
    assert by_id[PEANUT_VEG_DISH]["block_code"] == "E_ALLERGEN"
    assert by_id["D0002"]["block_code"] == "E_DIET"


def test_search_filters_in_sql_and_never_invents(user):
    client = user(diet="veg", allergens=["peanut"])
    found = client.get(
        "/api/restaurants", params={"min_spice": 3, "max_price": 300, "max_eta_minutes": 30}
    ).json()
    assert found["results"]
    for r in found["results"]:
        assert r["city"] == "Bengaluru" and r["is_open"]
        for d in r["matching_dishes"]:
            assert d["veg_type"] == "veg" and "peanut" not in d["allergens"]
            assert d["price"] <= 300 and d["spice_level"] >= 3 and d["eta_minutes"] <= 30
    missing = client.get("/api/restaurants", params={"q": "Spice House 7"}).json()
    assert missing["results"] == []
    # Real names only, own city (Bengaluru) first: R079 Spice Kitchen 79 is the closest there.
    assert [r["id"] for r in missing["did_you_mean"]] == ["R079", "R049", "R013"]
    assert client.get("/api/restaurants", params={"city": "Atlantis"}).status_code == 422


def test_guards_refuse_allergen_diet_and_closed(user):
    veg = user(diet="veg", allergens=["peanut"])
    r = veg.post("/api/cart/items", json={"dish_id": PEANUT_VEG_DISH})
    assert (r.status_code, code(r)) == (422, "E_ALLERGEN")
    assert code(veg.post("/api/cart/items", json={"dish_id": EGG_FRIED_RICE})) == "E_DIET"
    r = user(diet="nonveg").post("/api/cart/items", json={"dish_id": R013_DISH})
    assert (r.status_code, code(r)) == (422, "E_RESTAURANT_CLOSED")
    assert code(veg.post("/api/cart/items", json={"dish_id": "D9999"})) == "E_DISH_NOT_FOUND"
    assert veg.get("/api/cart").json()["items"] == []


def test_same_dish_two_profiles(user):
    eggetarian = user(diet="eggetarian", city="Delhi")
    ok = eggetarian.post("/api/cart/items", json={"dish_id": EGG_FRIED_RICE})
    assert ok.status_code == 200
    blocked = user(diet="eggetarian", allergens=["egg"], city="Delhi")
    assert code(blocked.post("/api/cart/items", json={"dish_id": EGG_FRIED_RICE})) == "E_ALLERGEN"


def test_cart_quantity_mixed_restaurant_and_qty_alias(user):
    client = user(diet="nonveg")
    cart = client.post("/api/cart/items", json={"dish_id": "D0001", "qty": 2}).json()
    assert cart["items"][0]["quantity"] == 2 and cart["total_inr"] == 686
    cart = client.post("/api/cart/items", json={"dish_id": "D0001"}).json()
    assert cart["items"][0]["quantity"] == 3
    assert client.patch("/api/cart/items/D0001", json={"quantity": 51}).status_code == 422
    r = client.post("/api/cart/items", json={"dish_id": "D0151"})  # R007, also Bengaluru
    assert code(r) == "E_MIXED_RESTAURANT"
    cart = client.post("/api/cart/items", json={"dish_id": "D0151", "replace_cart": True}).json()
    assert [i["dish_id"] for i in cart["items"]] == ["D0151"]
    assert client.delete("/api/cart/items/D0151").json()["items"] == []


def test_order_flow_replay_track_cancel(user):
    client = user(diet="veg", budget=300)
    client.post("/api/cart/items", json={"dish_id": "D0001", "quantity": 2})
    preview = client.post("/api/orders/preview").json()
    assert preview["confirmation_id"].startswith("conf_") and len(preview["confirmation_id"]) == 37
    assert preview["total_inr"] == 686
    assert preview["over_budget"] is True and preview["budget_inr"] == 300
    assert [w["code"] for w in preview["warnings"]] == ["E_BUDGET_WARNING"]
    body = {"confirmation_id": preview["confirmation_id"]}
    assert code(client.post("/api/orders", json=body)) == "E_OVER_BUDGET_RECONFIRM"
    order = client.post("/api/orders", json={**body, "confirm_over_budget": True})
    assert order.status_code == 201, order.text
    order = order.json()
    assert order["status"] == "PLACED" and order["total_inr"] == 686
    replay = client.post("/api/orders", json=body)
    assert (replay.status_code, code(replay)) == (409, "E_CONFIRMATION_USED")
    assert client.get("/api/cart").json()["items"] == []  # the cart was converted
    tracked = client.get(f"/api/orders/{order['id']}").json()
    assert tracked["id"] == order["id"] and len(tracked["timeline"]) == 5
    cancelled = client.post(f"/api/orders/{order['id']}/cancel").json()
    assert cancelled["status"] == "CANCELLED"
    assert code(client.post(f"/api/orders/{order['id']}/cancel")) == "E_ALREADY_CANCELLED"
    assert code(client.post("/api/orders", json={"confirmation_id": ""})) == (
        "E_CONFIRMATION_REQUIRED"
    )
    forged = client.post("/api/orders", json={"confirmation_id": "conf_" + "0" * 32})
    assert code(forged) == "E_CONFIRMATION_INVALID"


def test_phone_is_snapshotted_onto_preview_and_order(user):
    client = user(diet="veg")
    assert client.put("/api/me/profile", json={"phone": "9876543210"}).is_success
    order = ordered(client)
    assert order["delivery_address"]["phone"] == "+919876543210"
    client.post("/api/cart/items", json={"dish_id": "D0001"})
    preview = client.post("/api/orders/preview").json()
    assert preview["delivery_address"]["phone"] == "+919876543210"


def test_cart_changed_between_preview_and_place(user):
    client = user(diet="veg")
    client.post("/api/cart/items", json={"dish_id": "D0001"})
    preview = client.post("/api/orders/preview").json()
    client.post("/api/cart/items", json={"dish_id": "D0003"})
    r = client.post("/api/orders", json={"confirmation_id": preview["confirmation_id"]})
    assert (r.status_code, code(r)) == (409, "E_CART_CHANGED")
    assert client.post("/api/orders/preview").status_code == 200  # re-preview recovers


def test_expired_confirmation(user, monkeypatch):
    monkeypatch.setattr(settings, "confirmation_ttl_seconds", 1)
    client = user(diet="veg")
    client.post("/api/cart/items", json={"dish_id": "D0001"})
    preview = client.post("/api/orders/preview").json()
    time.sleep(1.2)
    r = client.post("/api/orders", json={"confirmation_id": preview["confirmation_id"]})
    assert code(r) == "E_CONFIRMATION_EXPIRED"


def test_high_value_needs_second_confirmation(user):
    client = user(diet="veg", city="Hyderabad")
    cart = client.post("/api/cart/items", json={"dish_id": PRICEY_DISH, "quantity": 5}).json()
    assert cart["total_inr"] == 2415 and cart["requires_reconfirmation"] is True
    preview = client.post("/api/orders/preview").json()
    assert preview["high_value"] is True and preview["over_budget"] is False
    assert preview["budget_inr"] is None
    body = {"confirmation_id": preview["confirmation_id"]}
    assert code(client.post("/api/orders", json=body)) == "E_HIGH_VALUE_RECONFIRM"
    r = client.post("/api/orders", json={**body, "confirm_high_value": True})
    assert r.status_code == 201, r.text


def test_over_budget_needs_second_confirmation(user):
    client = user(diet="veg", budget=300)
    cart = client.post("/api/cart/items", json={"dish_id": "D0001", "quantity": 1}).json()
    assert cart["total_inr"] == 343 and cart["requires_reconfirmation"] is True
    preview = client.post("/api/orders/preview").json()
    assert preview["over_budget"] is True and preview["budget_inr"] == 300
    assert preview["high_value"] is False
    body = {"confirmation_id": preview["confirmation_id"]}
    # First place is refused and confirmation is not consumed; wrong flag is also refused.
    first = client.post("/api/orders", json=body)
    assert (first.status_code, code(first)) == (409, "E_OVER_BUDGET_RECONFIRM")
    assert first.json()["error"]["details"] == {"total_inr": 343, "budget_inr": 300}
    wrong = client.post("/api/orders", json={**body, "confirm_high_value": True})
    assert (wrong.status_code, code(wrong)) == (409, "E_OVER_BUDGET_RECONFIRM")
    # Retry with confirm_over_budget=true succeeds using the same confirmation.
    ok = client.post("/api/orders", json={**body, "confirm_over_budget": True})
    assert ok.status_code == 201, ok.text


def test_over_budget_flag_before_refusal_rejected(user):
    client = user(diet="veg", budget=300)
    client.post("/api/cart/items", json={"dish_id": "D0001", "quantity": 1})
    body = {"confirmation_id": client.post("/api/orders/preview").json()["confirmation_id"]}
    first = client.post("/api/orders", json={**body, "confirm_over_budget": True})
    assert (first.status_code, code(first)) == (409, "E_OVER_BUDGET_RECONFIRM")
    again = client.post("/api/orders", json={**body, "confirm_over_budget": True})
    assert again.status_code == 201, again.text


def test_within_budget_and_no_budget_need_no_extra_step(user):
    within = user(diet="veg", budget=500)
    within.post("/api/cart/items", json={"dish_id": "D0001", "quantity": 1})
    preview = within.post("/api/orders/preview").json()
    assert preview["over_budget"] is False and preview["budget_inr"] == 500
    r1 = within.post("/api/orders", json={"confirmation_id": preview["confirmation_id"]})
    assert r1.status_code == 201

    no_budget = user(diet="veg")
    no_budget.post("/api/cart/items", json={"dish_id": "D0001", "quantity": 1})
    preview2 = no_budget.post("/api/orders/preview").json()
    assert preview2["over_budget"] is False and preview2["budget_inr"] is None
    r2 = no_budget.post("/api/orders", json={"confirmation_id": preview2["confirmation_id"]})
    assert r2.status_code == 201


def test_over_budget_and_high_value_needs_one_reconfirm(user):
    client = user(diet="veg", city="Hyderabad", budget=400)
    client.post("/api/cart/items", json={"dish_id": PRICEY_DISH, "quantity": 5})
    preview = client.post("/api/orders/preview").json()
    assert preview["high_value"] is True and preview["over_budget"] is True
    assert preview["budget_inr"] == 400
    body = {"confirmation_id": preview["confirmation_id"]}
    first = client.post("/api/orders", json=body)
    assert (first.status_code, code(first)) == (409, "E_HIGH_VALUE_RECONFIRM")
    err = first.json()["error"]
    assert "₹2000" in err["message"] and "₹400" in err["message"]
    assert err["details"] == {"total_inr": 2415, "budget_inr": 400}
    # One retry flag covers both rules (no second refusal).
    ok = client.post("/api/orders", json={**body, "confirm_high_value": True})
    assert ok.status_code == 201, ok.text


def test_concurrent_place_creates_one_order(user):
    client = user(diet="veg")
    client.post("/api/cart/items", json={"dish_id": "D0001"})
    body = {"confirmation_id": client.post("/api/orders/preview").json()["confirmation_id"]}
    results, start = [], threading.Barrier(2)

    def place():
        start.wait()
        results.append(client.post("/api/orders", json=body).status_code)

    threads = [threading.Thread(target=place) for _ in range(2)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert sorted(results) == [201, 409]
    assert len(client.get("/api/orders").json()) == 1


def test_cancel_rejected_once_preparing_and_sse_reaches_delivered(user, monkeypatch):
    monkeypatch.setattr(settings, "sim_speed", 1000)  # ~30 min ETA plays out in ~2 s
    client = user(diet="veg")
    order = ordered(client)
    time.sleep(0.6)
    r = client.post(f"/api/orders/{order['id']}/cancel")
    assert code(r) == "E_ORDER_NOT_CANCELLABLE"
    assert r.json()["error"]["details"]["current_status"] in ("PREPARING", "OUT_FOR_DELIVERY")
    with client.stream("GET", f"/api/orders/{order['id']}/events") as stream:
        assert stream.headers["content-type"].startswith("text/event-stream")
        assert stream.headers["x-accel-buffering"] == "no"
        body = "".join(stream.iter_text())
    assert body.count("event: order") >= 1 and '"status":"DELIVERED"' in body


def test_cross_user_probe_returns_not_found(user):
    alice, bob = user(diet="veg"), user(diet="veg")
    order = ordered(alice)
    alice.post("/api/cart/items", json={"dish_id": "D0001"})
    alice_conf = alice.post("/api/orders/preview").json()["confirmation_id"]

    assert code(bob.get(f"/api/orders/{order['id']}")) == "E_NOT_FOUND"
    assert code(bob.post(f"/api/orders/{order['id']}/cancel")) == "E_NOT_FOUND"
    assert code(bob.get(f"/api/orders/{order['id']}/events")) == "E_NOT_FOUND"
    assert code(bob.post("/api/orders", json={"confirmation_id": alice_conf})) == (
        "E_CONFIRMATION_INVALID"
    )
    assert bob.get("/api/orders").json() == []
    assert bob.get("/api/cart").json()["items"] == []
    assert len(alice.get("/api/cart").json()["items"]) == 1
    assert alice.get(f"/api/orders/{order['id']}").status_code == 200


# --- Days 1-2 test findings (docs/reports/days-1-2-test-findings.md) ---

HYDERABAD_DISH = "D1576"  # R064 Spice House 64, Hyderabad


def test_f1_out_of_city_refused_on_add_preview_and_place(user):
    r = user(diet="nonveg", city="Bengaluru").post(
        "/api/cart/items", json={"dish_id": HYDERABAD_DISH}
    )
    assert (r.status_code, code(r)) == (422, "E_OUT_OF_CITY")
    mover = user(diet="nonveg", city="Hyderabad")
    assert mover.post("/api/cart/items", json={"dish_id": HYDERABAD_DISH}).is_success
    conf = mover.post("/api/orders/preview").json()["confirmation_id"]
    assert mover.put("/api/me/profile", json={"city": "Bengaluru"}).is_success
    assert code(mover.post("/api/orders/preview")) == "E_OUT_OF_CITY"
    assert code(mover.post("/api/orders", json={"confirmation_id": conf})) == "E_OUT_OF_CITY"


def test_f1_did_you_mean_prefers_own_city_and_eta_is_from_user(user):
    client = user(diet="nonveg", city="Bengaluru")
    near = client.get("/api/restaurants", params={"q": "Spice House 7"}).json()["did_you_mean"]
    assert near and near[0]["city"] == "Bengaluru"
    delhi = client.get("/api/restaurants", params={"city": "Delhi", "limit": 2}).json()
    assert delhi["results"] and all(r["min_eta_minutes"] > 1000 for r in delhi["results"])


def test_f2_high_value_first_place_always_refused(user):
    client = user(diet="veg", city="Hyderabad")
    client.post("/api/cart/items", json={"dish_id": PRICEY_DISH, "quantity": 5})
    body = {"confirmation_id": client.post("/api/orders/preview").json()["confirmation_id"]}
    first = client.post("/api/orders", json={**body, "confirm_high_value": True})
    assert (first.status_code, code(first)) == (409, "E_HIGH_VALUE_RECONFIRM")
    again = client.post("/api/orders", json={**body, "confirm_high_value": True})
    assert again.status_code == 201, again.text


def test_f3_search_understands_phrases(user):
    def names(client, q):
        found = client.get("/api/restaurants", params={"q": q}).json()["results"]
        return [d for r in found for d in r["matching_dishes"]], found

    pune = user(diet="nonveg", city="Pune")
    _, found = names(pune, "chinese food")
    assert found and all(r["cuisine"] == "Chinese" for r in found)
    dishes, _ = names(pune, "veg noodles")
    assert dishes and all(d["veg_type"] == "veg" and "Noodles" in d["name"] for d in dishes)
    dishes, _ = names(user(diet="nonveg", city="Mumbai"), "biryanis")
    assert dishes and any("Biryani" in d["name"] for d in dishes)
    dishes, _ = names(user(diet="jain", city="Mumbai"), "jain lunch")
    assert dishes and all(d["jain_friendly"] for d in dishes)
    dishes, _ = names(user(diet="veg", allergens=["dairy"], city="Bengaluru"), "dinner")
    assert dishes and all("dairy" not in d["allergens"] for d in dishes)


def test_f6_profile_null_for_required_field_is_422(user):
    client = user(diet="jain")
    for field in ("diet", "city", "allergens"):
        r = client.put("/api/me/profile", json={field: None})
        assert (r.status_code, code(r)) == (422, "E_VALIDATION"), field
    assert client.get("/api/me").json()["profile"]["diet"] == "jain"


def test_f7_whitespace_confirmation_is_required_error(user):
    r = user(diet="veg").post("/api/orders", json={"confirmation_id": "   "})
    assert code(r) == "E_CONFIRMATION_REQUIRED"


def test_f8_did_you_mean_marks_closed(user):
    client = user(diet="nonveg", city="Bengaluru")
    near = client.get("/api/restaurants", params={"q": "Spice Junction 13"}).json()["did_you_mean"]
    r013 = {"id": "R013", "name": "Spice Junction 13", "city": "Bengaluru", "is_open": False}
    assert r013 in near


def test_f9_dish_field_is_price(user):
    dish = user(diet="veg").get("/api/restaurants/R001/menu").json()["dishes"][0]
    assert dish["id"] == "D0001" and dish["price"] == 343 and "price_inr" not in dish
