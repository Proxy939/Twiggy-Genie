"""Validate the raw dataset, then upsert it into PostgreSQL. Safe to run repeatedly.

Usage (from server/):  python scripts/import_dataset.py [data/raw]
Writes data/processed/import_report.json. Exit code is 1 on any validation or count error.
"""

import asyncio
import hashlib
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))  # make `app` importable

from sqlalchemy import func, select  # noqa: E402
from sqlalchemy.dialects.postgresql import insert  # noqa: E402
from validate_dataset import validate  # noqa: E402

from app.db.models import Dish, Restaurant  # noqa: E402
from app.db.session import get_engine  # noqa: E402

REPORT = Path(__file__).resolve().parents[1] / "data" / "processed" / "import_report.json"


async def upsert(model, rows: list[dict]) -> int:
    stmt = insert(model)
    stmt = stmt.on_conflict_do_update(
        index_elements=["id"], set_={c: stmt.excluded[c] for c in rows[0] if c != "id"}
    )
    async with get_engine().begin() as conn:
        await conn.execute(stmt, rows)
        return await conn.scalar(select(func.count()).select_from(model))


async def run(raw: Path) -> int:
    errors, restaurants, dishes = validate(raw)
    report = {
        "files": {
            p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(raw.iterdir())
        },
        "invalid_records": errors,
        "counts": {},
    }
    if not errors:
        # Descriptions go in byte-for-byte, injection text included; only `price` is renamed.
        dish_rows = [
            {**{k: v for k, v in d.items() if k != "price"}, "price_inr": d["price"]}
            for d in dishes
        ]
        counts = {
            "restaurants": await upsert(Restaurant, restaurants),
            "dishes": await upsert(Dish, dish_rows),
        }
        await get_engine().dispose()
        report["counts"] = counts
        expected = {"restaurants": len(restaurants), "dishes": len(dishes)}
        if counts != expected:
            errors.append(f"database counts {counts} != dataset counts {expected}")
        print(f"database:    {counts['restaurants']} restaurants, {counts['dishes']} dishes")
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(run(Path(sys.argv[1] if len(sys.argv) > 1 else "data/raw"))))
