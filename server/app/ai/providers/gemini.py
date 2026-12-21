"""Gemini (fallback chat model). Its key lives only in this module."""

from pydantic_ai.models.google import GoogleModel
from pydantic_ai.providers.google import GoogleProvider
from pydantic_ai.settings import ModelSettings

from app.ai.providers.base import MAX_TOKENS, TIMEOUT_SECONDS
from app.core.config import settings


def chat_model() -> GoogleModel | None:
    if not settings.gemini_api_key:
        return None
    return GoogleModel(
        settings.gemini_model,
        provider=GoogleProvider(api_key=settings.gemini_api_key),
        settings=ModelSettings(temperature=0, max_tokens=MAX_TOKENS, timeout=TIMEOUT_SECONDS),
    )
