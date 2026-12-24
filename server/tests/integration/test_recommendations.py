"""Recommendation shortlist over REST (recommend=true). twiggy_test has no dish vectors, so most
tests run keyword-only; the `vectors` fixture seeds a few for the hybrid path. Every hard rule
must still hold for every pick."""

import asyncio
import json
import re
from pathlib import Path

import asyncpg
import pytest
from sqlalchemy.engine import make_url

from app.core.config import settings
from app.modules.search import service

RAW = Path(__file__).resolve().parents[2] / "data" / "raw" / "restaurants.json"
RESTAURANTS = {r["id"]: r for r in json.loads(RAW.read_text(encoding="utf-8"))}
REASON = re.compile(r"^rated \d\.\d · \d+ min · ₹")


def picks(client, **params):
    out = client.get("/api/restaurants", params={**params, "recommend": "true"}).json()
    return out, ([out["top_pick"]] if out["top_pick"] else []) + out["alternatives"]


async def _sql(query: str) -> None:
    url = make_url(settings.database_url).set(drivername="postgresql")
    conn = await asyncpg.connect(url.render_as_string(hide_password=False))
    try:
        await conn.execute(query)
    finally:
        await conn.close()


@pytest.fixture
def vectors():
    """3-d stand-ins for Bengaluru: chicken dishes point at the query, R031 ("Biryani Express 31",
    a dessert place) sits close to it, everything else is orthogonal."""
    asyncio.run(
        _sql(
            "UPDATE dishes d SET embedding = CASE"
            " WHEN d.name ILIKE '%chicken%' THEN ARRAY[0.8, 0.6, 0]::real[]"
            " WHEN d.restaurant_id = 'R031' THEN ARRAY[0.75, 0, 0.661]::real[]"
            " ELSE ARRAY[0, 0, 1]::real[] END"
            " FROM restaurants r WHERE r.id = d.restaurant_id AND r.city = 'Bengaluru'"
        )
    )
    yield
    asyncio.run(_sql("UPDATE dishes SET embedding = NULL"))


@pytest.fixture
def fake_embed(monkeypatch):
    calls = []

    async def embed(texts):
        calls.append(texts)
        return [[1.0, 0.0, 0.0]], 1

    monkeypatch.setattr(service.sarvam, "embed", embed)
    return calls


def test_rest_browsing_never_embeds(user, vectors, fake_embed):
    client = user(diet="nonveg", city="Bengaluru")
    for params in ({}, {"q": "chicken"}):
        r = client.get("/api/restaurants", params=params)
        assert r.status_code == 200, r.text
        assert r.json()["top_pick"] is None and r.json()["alternatives"] == []
    assert fake_embed == []


def test_hybrid_biryani_shortlist_has_no_desserts(user, vectors, fake_embed):
    _, shortlist = picks(user(diet="nonveg", city="Bengaluru"), q="best chicken biryani near me")
    assert len(fake_embed) == 1 and len(shortlist) == 5
    assert all("Chicken" in p["name"] for p in shortlist)
    assert "R031" not in {p["restaurant_id"] for p in shortlist}


def test_best_chicken_biryani_shortlist_is_diverse_and_explained(user):
    out, shortlist = picks(user(diet="nonveg", city="Hyderabad"), q="best chicken biryani near me")
    assert out["results"] and out["top_pick"]
    assert "Biryani" in out["top_pick"]["name"]
    assert 1 <= len(shortlist) <= 5
    assert len({p["restaurant_id"] for p in shortlist}) >= min(3, len(shortlist))
    assert all(REASON.match(p["reason"]) for p in shortlist)


def test_partial_matches_still_recommend_when_no_dish_has_every_word(user):
    # Bengaluru has chicken dishes but no biryani: strict results are empty, the shortlist is not.
    out, shortlist = picks(user(diet="nonveg", city="Bengaluru"), q="best chicken biryani near me")
    assert out["results"] == [] and len(shortlist) == 5
    assert len({p["restaurant_id"] for p in shortlist}) >= 3
    assert all("Chicken" in p["name"] for p in shortlist)


def test_picks_keep_diet_allergen_city_and_open_rules(user):
    client = user(diet="veg", allergens=["peanut"], city="Bengaluru")
    # Not "biryani": it matched only restaurant names here (desserts at "Biryani Express 31").
    for params in ({}, {"q": "paneer"}):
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
