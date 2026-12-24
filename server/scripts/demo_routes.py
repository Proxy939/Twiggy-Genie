"""Fetch 5 demo road routes per city (1-2 km of road each) from the public OSRM demo server, once.
Usage (from server/):  python scripts/demo_routes.py
Writes client/public/routes/<city>.json. The app never calls OSRM at runtime.
"""

import json
import math
import sys
import time
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "server" / "data" / "raw" / "restaurants.json"
OUT = ROOT / "client" / "public" / "routes"
OSRM = (
    "https://router.project-osrm.org/route/v1/driving/{},{};{},{}?overview=full&geometries=geojson"
)
BEARINGS = (20, 92, 164, 236, 308)
DISTANCE_M = 900
MAX_POINTS = 300
MIN_DISTANCE_M = 1000
MAX_DISTANCE_M = 2000


def offset(lat: float, lng: float, bearing_deg: float, meters: float) -> tuple[float, float]:
    """Point `meters` away on `bearing_deg` (flat-earth approximation, fine for a few km)."""
    b = math.radians(bearing_deg)
    dlat = meters * math.cos(b) / 111_320
    dlng = meters * math.sin(b) / (111_320 * math.cos(math.radians(lat)))
    return round(lat + dlat, 6), round(lng + dlng, 6)


def thin(coords: list, limit: int = MAX_POINTS) -> list:
    if len(coords) <= limit:
        return coords
    step = math.ceil((len(coords) - 1) / (limit - 1))
    kept = coords[:-1:step]
    return kept + [coords[-1]]


def main() -> int:
    restaurants = json.loads(RAW.read_text(encoding="utf-8"))
    cities = sorted({r["city"] for r in restaurants})
    OUT.mkdir(parents=True, exist_ok=True)
    with httpx.Client(timeout=30) as client:
        for city in cities:
            picks = sorted(
                (r for r in restaurants if r["city"] == city and r["is_open"]),
                key=lambda r: r["id"],
            )
            routes = []
            for r in picks:
                if len(routes) == len(BEARINGS):
                    break
                lat2, lng2 = offset(r["lat"], r["lng"], BEARINGS[len(routes)], DISTANCE_M)
                resp = client.get(OSRM.format(r["lng"], r["lat"], lng2, lat2))
                resp.raise_for_status()
                body = resp.json()
                if body.get("code") != "Ok" or not body.get("routes"):
                    sys.exit(f"{city} {r['id']}: OSRM returned no route ({body.get('code')})")
                route = body["routes"][0]
                coords = thin(route["geometry"]["coordinates"])
                time.sleep(1)
                if route["distance"] < MIN_DISTANCE_M:
                    # Some demo restaurants sit offshore; both ends snap to the same street.
                    print(f"{city} {r['id']}: skipped, route only {route['distance']:.0f} m")
                    continue
                if route["distance"] > MAX_DISTANCE_M:
                    print(f"{city} {r['id']}: skipped, route {route['distance']:.0f} m is too long")
                    continue
                if len(coords) < 2:
                    sys.exit(f"{city} {r['id']}: route has fewer than 2 points")
                routes.append(
                    {
                        "restaurant_id": r["id"],
                        "restaurant_name": r["name"],
                        "coordinates": coords,
                        "distance_m": round(route["distance"]),
                        "duration_s": round(route["duration"]),
                    }
                )
            if len(routes) < len(BEARINGS):
                sys.exit(f"{city}: only {len(routes)} usable routes")
            path = OUT / f"{city.lower()}.json"
            path.write_text(json.dumps({"city": city, "routes": routes}), encoding="utf-8")
            points = [len(x["coordinates"]) for x in routes]
            print(f"{path.name}: {len(routes)} routes, {points} points")
    return 0


if __name__ == "__main__":
    sys.exit(main())
