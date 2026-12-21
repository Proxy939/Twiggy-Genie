"""Sarvam AI provider (primary). Chat, speech-to-text, text-to-speech and translation.

Skeleton only. All Sarvam HTTP calls live in this module so nothing else imports the vendor.
"""

from collections.abc import AsyncIterator
from typing import Any

from app.ai.providers.base import ChatMessage, ChatProvider


class SarvamChatProvider(ChatProvider):
    name = "sarvam"

    def __init__(self, api_key: str):
        self._api_key = api_key

    def chat_stream(
        self, messages: list[ChatMessage], tools: list[dict[str, Any]] | None = None
    ) -> AsyncIterator[str]:
        raise NotImplementedError("Sarvam chat is implemented with the agent")
