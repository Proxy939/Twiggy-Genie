"""The brief's /api/eval/token contract. Changes must be additive only."""


def test_eval_token_contract_schema(api):
    spec = api.get("/openapi.json").json()
    op = spec["paths"]["/api/eval/token"]["post"]
    ref = op["requestBody"]["content"]["application/json"]["schema"]["$ref"]
    body = spec["components"]["schemas"][ref.rsplit("/", 1)[1]]
    assert set(body["properties"]) == {"diet", "allergens", "city", "budget"}
    assert sorted(body["required"]) == ["city", "diet"]
    ref = op["responses"]["200"]["content"]["application/json"]["schema"]["$ref"]
    assert set(spec["components"]["schemas"][ref.rsplit("/", 1)[1]]["properties"]) == {"token"}
    assert "security" not in op  # open endpoint, no headers needed


def test_eval_token_creates_fresh_user_with_profile(api):
    body = {"diet": "jain", "allergens": ["peanut", "Milk"], "city": "chennai", "budget": 500}
    first = api.post("/api/eval/token", json=body)
    second = api.post("/api/eval/token", json=body)
    assert first.status_code == second.status_code == 200
    assert set(first.json()) == {"token"}
    me1 = api.get("/api/me", headers={"Authorization": f"Bearer {first.json()['token']}"}).json()
    me2 = api.get("/api/me", headers={"Authorization": f"Bearer {second.json()['token']}"}).json()
    assert me1["id"] != me2["id"]
    assert me1["is_eval_user"] is True
    profile = me1["profile"]
    assert (profile["city"], profile["diet"], profile["allergens"]) == (
        "Chennai",
        "jain",
        ["dairy", "peanut"],
    )
    assert profile["default_budget_inr"] == 500


def test_eval_token_rejects_bad_profiles(api):
    for body in (
        {"diet": "carnivore", "city": "Pune"},
        {"diet": "veg", "city": "Atlantis"},
        {"diet": "veg", "city": "Pune", "allergens": ["unicorn"]},
        {"diet": "veg", "city": "Pune", "budget": 0},
        {"city": "Pune"},
    ):
        assert api.post("/api/eval/token", json=body).status_code == 422, body
