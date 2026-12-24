"""Dish recommendations: retrieve (keyword + semantic), score, then diversify with MMR.

Pure functions, no I/O. Candidates arrive already filtered by every hard rule (city, diet,
allergens, Jain, open, price and other filters), so ranking can never surface a blocked dish.
"""

from dataclasses import dataclass, field

WEIGHTS = {
    "relevance": 0.40,
    "dish_rating": 0.15,
    "restaurant_rating": 0.10,
    "eta": 0.15,
    "price": 0.10,
    "taste": 0.10,
}
SEMANTIC_POOL = 40  # nearest dishes by vector added to the keyword hits
LAMBDA = 0.7  # MMR: weight of score versus novelty
# MMR reranks only the best-scored few, so novelty never lifts a weak match over strong ones.
MMR_POOL = 20
# A second dish from a restaurant already shortlisted must beat a fresh one by a clear margin.
REPEAT_PENALTY = 0.1
SPICE = {0: "not spicy", 1: "mild", 2: "mild", 3: "medium", 4: "hot", 5: "very hot"}


@dataclass
class Candidate:
    dish_id: str
    name: str
    restaurant_id: str
    restaurant_name: str
    cuisine: str
    price: int
    spice: int
    dish_rating: float
    restaurant_rating: float
    eta: int
    vec: list[float] | None
    score: float = 0.0


@dataclass
class Taste:
    """What the user ordered before (non-cancelled orders)."""

    dish_ids: set[str] = field(default_factory=set)
    restaurant_ids: set[str] = field(default_factory=set)
    cuisines: set[str] = field(default_factory=set)


# shortcut: one dot product per city candidate (query similarity only) in pure Python, move to
# pgvector or numpy past a few thousand dishes per city.
def _dot(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b, strict=False))


def _clamp(x: float) -> float:
    return max(0.0, min(1.0, x))


def keyword_score(c: Candidate, words: list[str]) -> float:
    dish, other = c.name.lower(), c.cuisine.lower()  # restaurant names are not dish evidence
    return sum(1.0 if w in dish else 0.5 if w in other else 0.0 for w in words) / len(words)


def _taste(c: Candidate, taste: Taste) -> float:
    return max(
        1.0 if c.dish_id in taste.dish_ids else 0.0,
        0.6 if c.restaurant_id in taste.restaurant_ids else 0.0,
        0.3 if c.cuisine in taste.cuisines else 0.0,
        0.0,
    )


def _mm(x: float, lo: float, hi: float) -> float:
    return (x - lo) / (hi - lo) if hi > lo else 1.0


def _price_fit(price: int, budget: int | None) -> float:
    if budget is None:
        return 0.5
    return 1.0 if price <= budget else max(0.0, 1 - (price - budget) / budget)


def score_all(
    cands: list[Candidate],
    words: list[str],
    qvec: list[float] | None,
    budget: int | None,
    taste: Taste,
) -> list[Candidate]:
    """Retrieve and score; returns the retrieved candidates, best first."""
    if not words:
        relevance = {id(c): 1.0 for c in cands}
    else:
        kw = {id(c): keyword_score(c, words) for c in cands}
        hits = [c for c in cands if kw[id(c)] > 0]
        if qvec is None:
            relevance = {id(c): kw[id(c)] for c in hits}
        else:
            sims = {id(c): _dot(c.vec, qvec) for c in cands if c.vec}
            nearest = sorted((c for c in cands if c.vec), key=lambda c: -sims[id(c)])
            pool = {id(c): c for c in [*hits, *nearest[:SEMANTIC_POOL]]}
            got = [sims[k] for k in pool if k in sims]
            lo, hi = (min(got), max(got)) if got else (0.0, 0.0)

            def norm(k: int) -> float:
                if k not in sims:
                    return 0.0
                return (sims[k] - lo) / (hi - lo) if hi > lo else 1.0

            relevance = {k: 0.6 * kw[k] + 0.4 * norm(k) for k in pool}
    kept = [c for c in cands if id(c) in relevance]
    # Ratings span about 3.0 to 4.9, so scale them over the candidates like relevance and ETA.
    dish_r, rest_r = (
        [c.dish_rating for c in kept] or [0],
        [c.restaurant_rating for c in kept] or [0],
    )
    d_lo, d_hi, r_lo, r_hi = min(dish_r), max(dish_r), min(rest_r), max(rest_r)
    out = []
    for c in kept:
        c.score = (
            WEIGHTS["relevance"] * relevance[id(c)]
            + WEIGHTS["dish_rating"] * _mm(c.dish_rating, d_lo, d_hi)
            + WEIGHTS["restaurant_rating"] * _mm(c.restaurant_rating, r_lo, r_hi)
            + WEIGHTS["eta"] * _clamp(1 - (c.eta - 15) / 45)
            + WEIGHTS["price"] * _price_fit(c.price, budget)
            + WEIGHTS["taste"] * _taste(c, taste)
        )
        out.append(c)
    return sorted(out, key=lambda c: (-c.score, c.dish_id))


def diversify(cands: list[Candidate], k: int = 5) -> list[Candidate]:
    """MMR over scored candidates: prefers other restaurants unless a dish scores much higher,
    and among similar scores prefers a different price band or spice level."""
    if not cands:
        return []
    top_price = max(c.price for c in cands)

    def sim(a: Candidate, b: Candidate) -> float:
        if a.restaurant_id == b.restaurant_id:
            return 1.0
        close_price = abs(a.price - b.price) <= 0.15 * top_price
        return 0.5 * close_price + 0.5 * (a.spice == b.spice)

    picked = [max(cands, key=lambda c: c.score)]
    rest = [c for c in cands if c is not picked[0]]
    while rest and len(picked) < k:
        used = {c.restaurant_id for c in picked}
        best = max(
            rest,
            key=lambda c: (
                LAMBDA * c.score
                - (1 - LAMBDA) * max(sim(c, p) for p in picked)
                - (REPEAT_PENALTY if c.restaurant_id in used else 0)
            ),
        )
        picked.append(best)
        rest = [c for c in rest if c is not best]
    return picked


def reason(c: Candidate, budget: int | None, taste: Taste) -> str:
    text = f"rated {c.dish_rating:.1f} · {c.eta} min · ₹{c.price:,} · {SPICE[c.spice]}"
    if c.restaurant_id in taste.restaurant_ids:
        return text + " · you ordered here before"
    if budget is not None and c.price <= budget:
        return text + f" · within your ₹{budget:,} budget"
    return text


def recommend(
    cands: list[Candidate],
    words: list[str],
    qvec: list[float] | None,
    budget: int | None,
    taste: Taste,
    k: int = 5,
) -> list[tuple[Candidate, str]]:
    picks = diversify(score_all(cands, words, qvec, budget, taste)[:MMR_POOL], k)
    return [(c, reason(c, budget, taste)) for c in picks]
