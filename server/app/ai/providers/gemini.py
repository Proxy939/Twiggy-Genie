"""Gemini (fallback chat model). Its key lives only in this module."""

from pydantic_ai.models.google import GoogleModel, GoogleModelSettings
from pydantic_ai.providers.google import GoogleProvider

from app.ai.providers.base import MAX_TOKENS, TIMEOUT_SECONDS
from app.core.config import settings


def chat_model() -> GoogleModel | None:
    if not settings.gemini_api_key:
        return None
    return GoogleModel(
        settings.gemini_model,
        provider=GoogleProvider(api_key=settings.gemini_api_key),
        # The fallback never reasons. Gemini 3 Flash can't fully switch thinking off; MINIMAL is the
        # lowest level (thinking_budget=0 is the Gemini 2.5 control).
        settings=GoogleModelSettings(
            temperature=0,
            max_tokens=MAX_TOKENS,
            timeout=TIMEOUT_SECONDS,
            google_thinking_config={"thinking_level": "MINIMAL"},
        ),
    )
