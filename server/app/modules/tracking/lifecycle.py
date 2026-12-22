"""Order status is computed from timestamps, never ticked, so every instance agrees with no worker.

status = f(now, placed_at, schedule, cancelled_at). The schedule holds seconds after placed_at.
"""

import math
from datetime import datetime, timedelta

STATUSES = ("PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED")
CANCELLABLE = {"PLACED", "ACCEPTED"}


def build_schedule(
    eta_minutes: int, max_prep_minutes: int, sim_speed: float, max_seconds: float | None = None
) -> dict[str, float]:
    """With max_seconds, a timeline longer than that is scaled down as a whole (stages keep
    their order); eta_minutes itself is never changed."""
    eta = eta_minutes * 60
    if max_seconds and eta / sim_speed > max_seconds:
        sim_speed = eta / max_seconds
    offsets = {
        "PLACED": 0,
        "ACCEPTED": 0.05 * eta,
        "PREPARING": 0.15 * eta,
        "OUT_FOR_DELIVERY": max(max_prep_minutes * 60, 0.15 * eta),
        "DELIVERED": eta,
    }
    return {status: seconds / sim_speed for status, seconds in offsets.items()}


def _at(placed_at: datetime, schedule: dict, status: str) -> datetime:
    return placed_at + timedelta(seconds=schedule[status])


def status_at(placed_at, schedule, cancelled_at, now: datetime) -> str:
    if cancelled_at is not None:
        return "CANCELLED"
    reached = [s for s in STATUSES if _at(placed_at, schedule, s) <= now]
    return reached[-1] if reached else "PLACED"


def timeline(placed_at, schedule, cancelled_at, now: datetime) -> list[dict]:
    cutoff = cancelled_at or now
    steps = [
        {
            "status": s,
            "at": _at(placed_at, schedule, s),
            "reached": _at(placed_at, schedule, s) <= cutoff,
        }
        for s in STATUSES
    ]
    if cancelled_at is None:
        return steps
    return [s for s in steps if s["reached"]] + [
        {"status": "CANCELLED", "at": cancelled_at, "reached": True}
    ]


def eta_remaining_minutes(placed_at, schedule, cancelled_at, now: datetime) -> int:
    if cancelled_at is not None:
        return 0
    left = (_at(placed_at, schedule, "DELIVERED") - now).total_seconds()
    return max(0, math.ceil(left / 60))
