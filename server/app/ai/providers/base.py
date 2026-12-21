"""The fallback policy shared by the chat providers."""

from pydantic_ai.exceptions import (
    ModelConnectionError,
    ModelQuotaExceededError,
    ModelRateLimitError,
    ModelRequestTimeout,
    ModelServerError,
    ModelUnavailableError,
)

from app.core.config import settings

MAX_TOKENS = 2048  # Sarvam's reasoning counts toward this, so leave room for the answer
TIMEOUT_SECONDS = 60

_RECOVERABLE = (
    ModelConnectionError,  # includes timeouts
    ModelRequestTimeout,
    ModelRateLimitError,  # 429
    ModelServerError,  # 5xx
    ModelUnavailableError,  # 503 / overloaded
)


def should_fall_back(exc: BaseException) -> bool:
    """Fall back only on errors another provider can fix: timeouts, connection errors, 429 and
    5xx, plus 402 (credit exhausted) when AI_FALLBACK_ON_QUOTA is on. Never on 400, 401, 403 or
    404, which must surface, or on a content refusal, which must not be routed around."""
    if isinstance(exc, ModelQuotaExceededError):
        return settings.ai_fallback_on_quota
    if isinstance(exc, _RECOVERABLE):
        return True
    status = getattr(exc, "status_code", None)
    if status == 402:
        return settings.ai_fallback_on_quota
    return isinstance(status, int) and (status == 429 or status >= 500)
