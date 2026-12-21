import time
from collections import defaultdict, deque

from app.core.exceptions import RateLimitedError


class RateLimiter:
    """Sliding-window counter per key.

    shortcut: counters live in this process (each instance counts alone, idle keys are never
    evicted), move them to Postgres or Redis when running several instances under real load.
    """

    def __init__(self, limit: int, window_seconds: float):
        self.limit = limit
        self.window = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str) -> None:
        now = time.monotonic()
        hits = self._hits[key]
        while hits and hits[0] <= now - self.window:
            hits.popleft()
        if len(hits) >= self.limit:
            raise RateLimitedError("Too many requests, try again in a minute.")
        hits.append(now)
