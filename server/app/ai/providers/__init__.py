"""Chat model selection: AI_PROVIDER first, the other vendor as fallback when its key is set."""

from functools import lru_cache

from pydantic_ai.capabilities import ModelFallback
from pydantic_ai.models import Model

from app.ai.providers import gemini, sarvam
from app.ai.providers.base import should_fall_back
from app.core.config import settings
from app.core.exceptions import UnavailableError


@lru_cache
def _models(reasoning: bool = False) -> tuple[tuple[str, Model], ...]:
    # The reasoning switch applies to Sarvam; Gemini (fallback) always uses minimal thinking.
    builders = {"sarvam": lambda: sarvam.chat_model(reasoning), "gemini": gemini.chat_model}
    order = [settings.ai_provider, *(name for name in builders if name != settings.ai_provider)]
    return tuple((name, m) for name in order if (m := builders[name]()) is not None)


def chat_setup(reasoning: bool = False) -> tuple[Model, list]:
    """(primary model, capabilities). Built once per process and setting, so HTTP clients are
    reused."""
    models = [m for _, m in _models(reasoning)]
    if not models:
        raise UnavailableError("Chat is not configured on this server.", "E_AI_NOT_CONFIGURED")
    primary, *rest = models
    return primary, [ModelFallback(*rest, fallback_on=should_fall_back)] if rest else []
