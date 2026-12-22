from datetime import UTC, datetime, timedelta
from types import SimpleNamespace as NS

import pytest

from app.core.config import settings
from app.core.exceptions import RuleError
from app.modules.carts.guards import check_open, dish_block, within_hours
from app.modules.search.geo import eta_minutes, haversine_km, travel_minutes
from app.modules.search.service import meal_slot
from app.modules.tracking import lifecycle


def dish(veg_type="veg", allergens=(), jain=True):
    return NS(
        id="D9999",
        name="Test dish",
        veg_type=veg_type,
        allergens=list(allergens),
        jain_friendly=jain,
    )


def profile(diet, allergens=()):
    return NS(diet=diet, allergens=list(allergens))


EGG_FRIED_RICE = dish("egg", ["egg", "soy"], jain=False)


@pytest.mark.parametrize(
    ("d", "p", "code"),
    [
        (dish("veg"), profile("veg"), None),
        (dish("egg"), profile("veg"), "E_DIET"),
        (dish("nonveg"), profile("veg"), "E_DIET"),
        (dish("nonveg"), profile("eggetarian"), "E_DIET"),
        (dish("nonveg"), profile("nonveg"), None),
        (dish("veg", jain=False), profile("jain"), "E_DIET"),
        (dish("veg", jain=True), profile("jain"), None),
        (dish("egg", jain=True), profile("jain"), "E_DIET"),
        (dish("veg", ["peanut"]), profile("nonveg", ["peanut"]), "E_ALLERGEN"),
        (dish("veg", ["gluten"]), profile("veg", ["peanut"]), None),
        # Same dish, two profiles: allergen is checked independently of diet.
        (EGG_FRIED_RICE, profile("eggetarian"), None),
        (EGG_FRIED_RICE, profile("eggetarian", ["egg"]), "E_ALLERGEN"),
        (EGG_FRIED_RICE, profile("nonveg", ["egg"]), "E_ALLERGEN"),
    ],
)
def test_diet_allergen_jain_matrix(d, p, code):
    block = dish_block(d, p)
    assert (block[0] if block else None) == code


def test_open_hours_wrap_midnight():
    ist = lambda h, m=0: datetime(2026, 12, 21, h, m, tzinfo=UTC) - timedelta(hours=5, minutes=30)  # noqa: E731
    assert within_hours("18:00-02:00", ist(23))
    assert within_hours("18:00-02:00", ist(1, 59))
    assert not within_hours("18:00-02:00", ist(2))
    assert not within_hours("18:00-02:00", ist(12))
    assert within_hours("10:00-23:00", ist(10))
    assert not within_hours("10:00-23:00", ist(23))


def test_is_open_is_the_hard_gate(monkeypatch):
    closed = NS(id="R013", name="X", is_open=False, open_hours="10:00-23:00")
    with pytest.raises(RuleError) as err:
        check_open(closed)
    assert err.value.code == "E_RESTAURANT_CLOSED"
    late = NS(id="R1", name="Y", is_open=True, open_hours="18:00-02:00")
    noon_ist = datetime(2026, 12, 21, 6, 30, tzinfo=UTC)
    check_open(late, noon_ist)  # D1: hours are not enforced by default
    monkeypatch.setattr(settings, "enforce_open_hours", True)
    with pytest.raises(RuleError):
        check_open(late, noon_ist)


def test_eta_with_known_coordinates(monkeypatch):
    bengaluru, chennai = (12.9716, 77.5946), (13.0827, 80.2707)
    assert haversine_km(bengaluru, chennai) == pytest.approx(290, abs=5)
    assert eta_minutes(10, bengaluru, bengaluru) == 10
    assert travel_minutes(10, speed_kmh=20) == 30
    monkeypatch.setattr(settings, "delivery_speed_kmh", 40)
    assert travel_minutes(10) == 15


def test_status_is_computed_at_fixed_clock_values():
    placed = datetime(2026, 12, 21, 12, 0, tzinfo=UTC)
    schedule = lifecycle.build_schedule(eta_minutes=40, max_prep_minutes=20, sim_speed=1)
    at = lambda minutes: placed + timedelta(minutes=minutes)  # noqa: E731
    assert [lifecycle.status_at(placed, schedule, None, at(m)) for m in (0, 2, 6, 20, 39, 40)] == [
        "PLACED",
        "ACCEPTED",
        "PREPARING",
        "OUT_FOR_DELIVERY",
        "OUT_FOR_DELIVERY",
        "DELIVERED",
    ]
    assert lifecycle.eta_remaining_minutes(placed, schedule, None, at(30)) == 10
    assert lifecycle.status_at(placed, schedule, at(1), at(30)) == "CANCELLED"
    steps = lifecycle.timeline(placed, schedule, at(1), at(30))
    assert [s["status"] for s in steps] == ["PLACED", "CANCELLED"]
    fast = lifecycle.build_schedule(eta_minutes=40, max_prep_minutes=20, sim_speed=60)
    assert lifecycle.status_at(placed, fast, None, at(1)) == "DELIVERED"


def test_schedule_cap_scales_the_whole_timeline():
    plain = lifecycle.build_schedule(eta_minutes=120, max_prep_minutes=30, sim_speed=1)
    assert lifecycle.build_schedule(120, 30, 1, max_seconds=None) == plain
    assert lifecycle.build_schedule(120, 30, 1, max_seconds=99_999) == plain  # under the cap
    capped = lifecycle.build_schedule(120, 30, 1, max_seconds=900)
    offsets = [capped[s] for s in lifecycle.STATUSES]
    assert offsets == sorted(offsets) and offsets[-1] == 900
    assert capped == pytest.approx({s: v * 900 / 7200 for s, v in plain.items()})


@pytest.mark.parametrize(
    ("utc_hour", "slot"),
    [(0, "breakfast"), (7, "lunch"), (14, "dinner"), (18, "late_night"), (22, "late_night")],
)
def test_meal_slot_uses_ist(utc_hour, slot):
    # IST = UTC + 5:30, so 02:00 UTC is 07:30 IST.
    assert meal_slot(datetime(2026, 12, 21, utc_hour, 0, tzinfo=UTC))[0] == slot
