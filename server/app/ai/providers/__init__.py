"""Chat model selection: AI_PROVIDER first, the other vendor as fallback when its key is set."""

from functools import lru_cache

from pydantic_ai.capabilities import ModelFallback
from pydantic_ai.models import Model

from app.ai.providers import gemini, sarvam
from app.ai.providers.base import should_fall_back
from app.core.config import settings
from app.core.exceptions import RateLimitedError, UnavailableError


@lru_cache
def _models() -> tuple[tuple[str, Model], ...]:
    builders = {"sarvam": sarvam.chat_model, "gemini": gemini.chat_model}
    order = [settings.ai_provider, *(name for name in builders if name != settings.ai_provider)]
    return tuple((name, m) for name in order if (m := builders[name]()) is not None)


def chat_setup(use_sarvam: bool = True) -> tuple[Model, list]:
    """(primary model, capabilities). Built once per process so HTTP clients are reused.
    use_sarvam=False (a usage cap is used up) leaves Sarvam out, so chat runs on Gemini."""
    configured = _models()
    models = [m for name, m in configured if use_sarvam or name != "sarvam"]
    if not models and configured:
        raise RateLimitedError(
            "Genie has used today's chat limit. Try again tomorrow.", "E_CHAT_LIMIT"
        )
    if not models:
        raise UnavailableError("Chat is not configured on this server.", "E_AI_NOT_CONFIGURED")
    primary, *rest = models
    return primary, [ModelFallback(*rest, fallback_on=should_fall_back)] if rest else []
