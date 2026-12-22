"""The demo map routes (client/public/routes) stay short: 5 per city, 1-2 km of road each."""

import json
from pathlib import Path

ROUTES = Path(__file__).resolve().parents[3] / "client" / "public" / "routes"


def test_demo_routes_are_1_to_2_km():
    files = sorted(ROUTES.glob("*.json"))
    assert len(files) == 6
    for path in files:
        routes = json.loads(path.read_text(encoding="utf-8"))["routes"]
        assert len(routes) == 5, path.name
        for r in routes:
            assert len(r["coordinates"]) >= 2, (path.name, r["restaurant_id"])
            assert 1000 <= r["distance_m"] <= 2000, (path.name, r["restaurant_id"])
