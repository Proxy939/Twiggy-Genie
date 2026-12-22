"""Embed dishes with Sarvam embeddinggemma-2 for semantic recommendations. One-off; re-runnable.

Usage (from server/):  python scripts/embed_dishes.py [--all]
By default only dishes without a vector are embedded; --all re-embeds every dish.
"""

import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))  # make `app` importable

from sqlalchemy import func, select, update  # noqa: E402

from app.ai.providers import sarvam  # noqa: E402
from app.db.models import Dish, Restaurant  # noqa: E402
from app.db.session import get_engine, get_sessionmaker  # noqa: E402

BATCH = 100
RUPEES_PER_TOKEN = 2 / 1_000_000


def document(dish: Dish, restaurant: Restaurant) -> str:
    # Structured fields only: the restaurant description is untrusted text and never embedded.
    return (
        f"title: {dish.name} | text: {dish.name}, a {dish.veg_type} {restaurant.cuisine} dish"
        f" from {restaurant.name} in {restaurant.city}. Spice {dish.spice_level} of 5."
    )


async def run(everything: bool) -> int:
    async with get_sessionmaker()() as session:
        query = select(Dish, Restaurant).join(Restaurant, Restaurant.id == Dish.restaurant_id)
        if not everything:
            query = query.where(Dish.embedding.is_(None))
        rows = (await session.execute(query.order_by(Dish.id))).all()
        tokens = 0
        for start in range(0, len(rows), BATCH):
            batch = rows[start : start + BATCH]
            vectors, used = await sarvam.embed([document(d, r) for d, r in batch])
            tokens += used
            await session.execute(
                update(Dish),
                [{"id": d.id, "embedding": v} for (d, _), v in zip(batch, vectors, strict=True)],
            )
            await session.commit()
            print(f"embedded {start + len(batch)} of {len(rows)}")
        stored = await session.scalar(select(func.count()).where(Dish.embedding.is_not(None)))
        total = await session.scalar(select(func.count()).select_from(Dish))
    await get_engine().dispose()
    print(f"dishes embedded: {len(rows)}")
    print(f"prompt tokens:   {tokens}")
    print(f"cost:            Rs {tokens * RUPEES_PER_TOKEN:.4f}")
    print(f"stored: {stored} of {total} dishes have vectors")
    return 0 if stored == total else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(run("--all" in sys.argv[1:])))
