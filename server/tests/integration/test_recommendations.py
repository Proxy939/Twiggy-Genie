"""Recommendation shortlist over REST. twiggy_test has no dish vectors, so this is the
keyword-only path; every hard rule must still hold for every pick."""

import json
import re
from pathlib import Path

RAW = Path(__file__).resolve().parents[2] / "data" / "raw" / "restaurants.json"
RESTAURANTS = {r["id"]: r for r in json.loads(RAW.read_text(encoding="utf-8"))}
REASON = re.compile(r"^rated \d\.\d · \d+ min · ₹")


def picks(client, **params):
    out = client.get("/api/restaurants", params=params).json()
    return out, ([out["top_pick"]] if out["top_pick"] else []) + out["alternatives"]


def test_best_chicken_biryani_shortlist_is_diverse_and_explained(user):
    out, shortlist = picks(user(diet="nonveg", city="Hyderabad"), q="best chicken biryani near me")
    assert out["results"] and out["top_pick"]
    assert "Biryani" in out["top_pick"]["name"]
    assert 1 <= len(shortlist) <= 5
    assert len({p["restaurant_id"] for p in shortlist}) == len(shortlist)
    assert all(REASON.match(p["reason"]) for p in shortlist)


def test_partial_matches_still_recommend_when_no_dish_has_every_word(user):
    # Bengaluru has chicken dishes but no biryani: strict results are empty, the shortlist is not.
    out, shortlist = picks(user(diet="nonveg", city="Bengaluru"), q="best chicken biryani near me")
    assert out["results"] == [] and len(shortlist) == 5
    assert len({p["restaurant_id"] for p in shortlist}) == 5
    assert all("Chicken" in p["name"] for p in shortlist)


def test_picks_keep_diet_allergen_city_and_open_rules(user):
    client = user(diet="veg", allergens=["peanut"], city="Bengaluru")
    for params in ({}, {"q": "biryani"}):
        _, shortlist = picks(client, **params)
        assert shortlist, params
        for p in shortlist:
            restaurant = RESTAURANTS[p["restaurant_id"]]
            assert p["veg_type"] == "veg" and "peanut" not in p["allergens"]
            assert restaurant["city"] == "Bengaluru" and restaurant["is_open"]


def test_jain_picks_are_jain_friendly(user):
    _, shortlist = picks(user(diet="jain", city="Mumbai"))
    assert shortlist and all(p["jain_friendly"] for p in shortlist)


def test_price_filter_applies_to_picks(user):
    _, shortlist = picks(user(diet="nonveg", city="Bengaluru"), max_price=200)
    assert shortlist and all(p["price"] <= 200 for p in shortlist)


def test_no_match_has_no_shortlist_and_keeps_did_you_mean(user):
    out, _ = picks(user(diet="veg", allergens=["peanut"]), q="Spice House 7")
    assert out["top_pick"] is None and out["alternatives"] == []
    assert [r["id"] for r in out["did_you_mean"]] == ["R079", "R049", "R013"]
