import logging

from app.core.exceptions import UnavailableError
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


def test_diversity_one_dish_per_restaurant_until_others_run_out():
    top = [cand(f"D{i}", "R1", rating=5.0) for i in range(6)]
    others = [cand(f"E{i}", f"R{i + 2}", rating=3.0) for i in range(3)]
    picks = ranker.diversify(ranker.score_all(top + others, [], None, None, Taste()))
    rids = [p.restaurant_id for p in picks]
    assert len(picks) == 5 and len(set(rids)) == 4
    assert rids[:4].count("R1") == 1 and rids[4] == "R1"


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
