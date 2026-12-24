import logging
import uuid

import pytest

from app.core.exceptions import RuleError, UnavailableError
from app.modules.search import ranker, service
from app.modules.search.ranker import Candidate, Taste


def cand(dish_id, rid, *, name="Chicken Biryani", price=300, spice=2, rating=4.5, vec=None):
    return Candidate(
        dish_id=dish_id,
        name=name,
        restaurant_id=rid,
        restaurant_name=f"Place {rid}",
        cuisine="Hyderabadi",
        price=price,
        spice=spice,
        dish_rating=rating,
        restaurant_rating=4.2,
        eta=25,
        vec=vec,
    )


def _scored(*pairs):
    out = []
    for c, score in pairs:
        c.score = score
        out.append(c)
    return out


def test_diversity_prefers_a_fresh_restaurant_at_close_scores():
    first, repeat, fresh = cand("D1", "R1"), cand("D2", "R1"), cand("D3", "R2")
    picks = ranker.diversify(_scored((first, 0.8), (repeat, 0.78), (fresh, 0.70)), k=2)
    assert picks[1] is fresh


def test_diversity_lets_a_much_stronger_repeat_win():
    first, repeat, fresh = cand("D1", "R1"), cand("D2", "R1"), cand("D3", "R2")
    picks = ranker.diversify(_scored((first, 0.8), (repeat, 0.80), (fresh, 0.30)), k=2)
    assert picks[1] is repeat


def test_restaurant_name_gives_no_keyword_credit():
    jamun = cand("G1", "R31", name="Gulab Jamun", rating=5.0)
    jamun.restaurant_name, jamun.cuisine = "Biryani Express 31", "Desserts"
    cands = [jamun, *(cand(f"C{i}", "R1", name="Chicken Curry") for i in range(3))]
    assert ranker.keyword_score(jamun, ["chicken", "biryani"]) == 0
    picks = ranker.recommend(cands, ["chicken", "biryani"], None, None, Taste())
    assert "G1" not in {c.dish_id for c, _ in picks}


def test_rating_counts_as_much_as_eta():
    low, high = cand("D1", "R1", rating=3.4), cand("D2", "R2", rating=4.8)
    low.eta, high.eta = 20, 40
    assert ranker.score_all([low, high], [], None, None, Taste())[0] is high


def test_scoring_does_one_dot_product_per_candidate(monkeypatch):
    calls = 0
    real = ranker._dot

    def counting(a, b):
        nonlocal calls
        calls += 1
        return real(a, b)

    monkeypatch.setattr(ranker, "_dot", counting)
    cands = [cand(f"D{i}", f"R{i}", vec=[1.0, 0.0, 0.0]) for i in range(300)]
    taste = Taste(dish_ids={f"D{i}" for i in range(50)})
    ranker.recommend(cands, ["biryani"], [1.0, 0.0, 0.0], None, taste)
    assert calls <= 300


def test_past_orders_rank_a_known_dish_first():
    known, other = cand("D1", "R1"), cand("D2", "R2")
    got = ranker.score_all([other, known], [], None, None, Taste(dish_ids={"D1"}))
    assert got[0] is known


async def test_query_length_is_bounded():
    with pytest.raises(RuleError):
        await service.search_restaurants(None, uuid.uuid4(), query="x" * 101)


def test_diversity_prefers_other_price_or_spice_among_equal_scores():
    first = cand("D1", "R1", price=300, spice=2)
    same = cand("D2", "R2", price=300, spice=2)
    other = cand("D3", "R3", price=600, spice=4)
    for c in (first, same, other):
        c.score = 0.8
    picks = ranker.diversify([first, same, other], k=2)
    assert picks[1] is other


def test_keyword_only_drops_non_matching_dishes():
    cands = [cand("D1", "R1"), cand("D2", "R2", name="Masala Dosa")]
    cands[1].cuisine = "South Indian"
    got = ranker.score_all(cands, ["chicken", "biryani"], None, None, Taste())
    assert [c.dish_id for c in got] == ["D1"]


def test_hybrid_returns_a_semantic_only_hit():
    q = [1.0, 0.0, 0.0]
    near = cand("D2", "R2", name="Dum Pukht Rice", vec=[0.9, 0.436, 0.0])
    near.cuisine = "Awadhi"
    far = cand("D3", "R3", name="Gulab Jamun", vec=[0.0, 0.0, 1.0])
    far.cuisine = "Dessert"
    cands = [cand("D1", "R1", vec=[0.8, 0.6, 0.0]), near, far]
    ids = {c.dish_id for c in ranker.score_all(cands, ["biryani"], q, None, Taste())}
    assert {"D1", "D2"} <= ids  # D2 matches no word, only the vector


def test_budget_and_taste_raise_score():
    def score(budget, taste):
        return ranker.score_all([cand("D1", "R1", price=250)], [], None, budget, taste)[0].score

    plain = score(None, Taste())
    assert score(300, Taste()) > plain
    assert score(None, Taste(restaurant_ids={"R1"})) > plain


def test_reason_is_factual():
    c = cand("D1", "R1", price=289, spice=1, rating=4.7)
    c.eta = 22
    assert ranker.reason(c, None, Taste()) == "rated 4.7 · 22 min · ₹289 · mild"
    assert ranker.reason(c, 300, Taste()).endswith(" · within your ₹300 budget")
    assert ranker.reason(c, 300, Taste(restaurant_ids={"R1"})).endswith(
        " · you ordered here before"
    )


async def test_query_vector_falls_back_to_keyword_only(monkeypatch, caplog):
    async def down(texts):
        raise UnavailableError("The embedding service is unavailable.", "E_EMBEDDINGS")

    monkeypatch.setattr(service.sarvam, "embed", down)
    with caplog.at_level(logging.WARNING, logger=service.__name__):
        assert await service.query_vector("chicken biryani") is None
    assert "keyword-only" in caplog.text
