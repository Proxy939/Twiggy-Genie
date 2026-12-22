import uuid


def _signup(api, **overrides):
    body = {
        "email": f"user-{uuid.uuid4().hex[:10]}@example.com",
        "password": "correct horse battery",
        "city": "pune",
        "diet": "non-veg",
        "allergens": ["Peanuts"],
        **overrides,
    }
    r = api.post("/api/auth/signup", json=body)
    assert r.status_code == 201, r.text
    return body, r.json()


def _auth(token):
    return {"Authorization": f"Bearer {token}"}


def test_signup_login_me_round_trip(api):
    body, _ = _signup(api)
    login = api.post(
        "/api/auth/login", json={"email": body["email"].upper(), "password": body["password"]}
    )
    assert login.status_code == 200
    me = api.get("/api/me", headers=_auth(login.json()["token"])).json()
    assert me["email"] == body["email"]
    assert me["is_eval_user"] is False
    assert me["profile"]["city"] == "Pune"
    assert me["profile"]["diet"] == "nonveg"
    assert me["profile"]["allergens"] == ["peanut"]


def test_duplicate_email_conflicts(api):
    body, _ = _signup(api)
    r = api.post("/api/auth/signup", json=body)
    assert r.status_code == 409
    assert r.json()["error"]["code"] == "E_EMAIL_TAKEN"


def test_wrong_password_and_unknown_email_look_the_same(api):
    body, _ = _signup(api)
    wrong = api.post("/api/auth/login", json={"email": body["email"], "password": "nope-nope"})
    unknown = api.post(
        "/api/auth/login", json={"email": "nobody@example.com", "password": "nope-nope"}
    )
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()


def test_logout_revokes_token(api):
    _, session = _signup(api)
    headers = _auth(session["token"])
    assert api.post("/api/auth/logout", headers=headers).status_code == 204
    assert api.get("/api/me", headers=headers).status_code == 401


def test_me_requires_token(api):
    assert api.get("/api/me").status_code == 401
    assert api.get("/api/me", headers=_auth("garbage")).status_code == 401


def test_profile_update_validates_and_clears_old_coordinates(api):
    _, session = _signup(api, city="Delhi")
    headers = _auth(session["token"])
    r = api.put("/api/me/profile", headers=headers, json={"lat": 28.6, "lng": 77.2})
    assert r.json()["profile"]["lat"] == 28.6
    r = api.put("/api/me/profile", headers=headers, json={"city": "MUMBAI", "allergens": ["nuts"]})
    profile = r.json()["profile"]
    assert profile["city"] == "Mumbai" and profile["lat"] is None
    assert profile["allergens"] == ["peanut", "tree_nut"]
    bad = api.put("/api/me/profile", headers=headers, json={"allergens": ["glitter"]})
    assert bad.status_code == 422


def test_phone_is_optional_validated_and_clearable(api):
    _, session = _signup(api, phone="+91 98765-43210")
    headers = _auth(session["token"])
    assert api.get("/api/me", headers=headers).json()["profile"]["phone"] == "+919876543210"
    bad = api.put("/api/me/profile", headers=headers, json={"phone": "12345"})
    assert (bad.status_code, bad.json()["error"]["code"]) == (422, "E_VALIDATION")
    cleared = api.put("/api/me/profile", headers=headers, json={"phone": None})
    assert cleared.json()["profile"]["phone"] is None
    _, no_phone = _signup(api)
    assert api.get("/api/me", headers=_auth(no_phone["token"])).json()["profile"]["phone"] is None


def test_mcp_token_create_and_revoke_is_owner_only(api, base_url):
    _, alice = _signup(api)
    _, bob = _signup(api)
    created = api.post("/api/me/tokens", headers=_auth(alice["token"]))
    assert created.status_code == 201
    mcp_token = created.json()
    assert mcp_token["kind"] == "mcp"
    assert api.get("/api/me", headers=_auth(mcp_token["token"])).status_code == 200
    # Bob cannot revoke Alice's token, and can't tell it exists.
    probe = api.delete(f"/api/me/tokens/{mcp_token['id']}", headers=_auth(bob["token"]))
    assert probe.status_code == 404
    ok = api.delete(f"/api/me/tokens/{mcp_token['id']}", headers=_auth(alice["token"]))
    assert ok.status_code == 204
    assert api.get("/api/me", headers=_auth(mcp_token["token"])).status_code == 401
    assert api.post("/mcp", json={}, headers=_auth(mcp_token["token"])).status_code == 401
