"""Default user location per dataset city, and the one ETA definition used everywhere."""

import math

from sqlalchemy import func

from app.core.config import settings

# Source: each city's Wikipedia infobox coordinates (city centre), rounded to 4 decimals.
CITY_CENTRES: dict[str, tuple[float, float]] = {
    "Bengaluru": (12.9716, 77.5946),
    "Chennai": (13.0827, 80.2707),
    "Delhi": (28.6139, 77.2090),
    "Hyderabad": (17.3850, 78.4867),
    "Mumbai": (19.0760, 72.8777),
    "Pune": (18.5204, 73.8567),
}

EARTH_RADIUS_KM = 6371.0


def user_location(profile) -> tuple[float, float]:
    """Profile coordinates if set, else the profile city's centre."""
    if profile.lat is not None and profile.lng is not None:
        return profile.lat, profile.lng
    return CITY_CENTRES[profile.city]


def haversine_km(a: tuple[float, float], b: tuple[float, float]) -> float:
    lat1, lng1, lat2, lng2 = map(math.radians, (*a, *b))
    h = (
        math.sin((lat2 - lat1) / 2) ** 2
        + math.cos(lat1) * math.cos(lat2) * math.sin((lng2 - lng1) / 2) ** 2
    )
    return 2 * EARTH_RADIUS_KM * math.asin(math.sqrt(h))


def travel_minutes(km: float, speed_kmh: float | None = None) -> int:
    return math.ceil(km / (speed_kmh or settings.delivery_speed_kmh) * 60)


def eta_minutes(prep_minutes: int, restaurant: tuple[float, float], user: tuple[float, float]):
    return prep_minutes + travel_minutes(haversine_km(restaurant, user))


def sql_distance_km(lat_col, lng_col, user: tuple[float, float]):
    """haversine_km as a SQL expression, so search can filter and sort on ETA in Postgres."""
    lat1, lng1 = math.radians(user[0]), math.radians(user[1])
    lat2, lng2 = func.radians(lat_col), func.radians(lng_col)
    h = func.power(func.sin((lat2 - lat1) / 2), 2) + math.cos(lat1) * func.cos(lat2) * func.power(
        func.sin((lng2 - lng1) / 2), 2
    )
    return 2 * EARTH_RADIUS_KM * func.asin(func.sqrt(h))


def sql_eta_minutes(prep_col, distance_km):
    return prep_col + func.ceil(distance_km / settings.delivery_speed_kmh * 60)
