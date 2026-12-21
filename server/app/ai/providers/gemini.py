"""Gemini provider (optional fallback). Skeleton only."""

from collections.abc import AsyncIterator
from typing import Any

from app.ai.providers.base import ChatMessage, ChatProvider


class GeminiChatProvider(ChatProvider):
    name = "gemini"

    def __init__(self, api_key: str):
        self._api_key = api_key

    def chat_stream(
        self, messages: list[ChatMessage], tools: list[dict[str, Any]] | None = None
    ) -> AsyncIterator[str]:
        raise NotImplementedError("Gemini chat is implemented with the agent")
