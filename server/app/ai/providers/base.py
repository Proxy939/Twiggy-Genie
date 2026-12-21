"""Provider-independent AI interfaces. The agent depends on these, never on a vendor SDK."""

from abc import ABC, abstractmethod
from collections.abc import AsyncIterator
from dataclasses import dataclass, field
from typing import Any


class ProviderError(Exception):
    """Raised by providers. Only recoverable errors may trigger fallback to another provider.

    Recoverable: timeouts, 429 rate limits, 5xx. Not recoverable: invalid API key,
    policy rejections, malformed requests. Those must surface, never be retried.
    """

    def __init__(self, message: str, *, recoverable: bool):
        super().__init__(message)
        self.recoverable = recoverable


@dataclass
class ChatMessage:
    role: str  # system | user | assistant | tool
    content: str
    tool_call_id: str | None = None
    tool_calls: list[dict[str, Any]] = field(default_factory=list)


class ChatProvider(ABC):
    name: str

    @abstractmethod
    def chat_stream(
        self, messages: list[ChatMessage], tools: list[dict[str, Any]] | None = None
    ) -> AsyncIterator[str]:
        """Stream assistant text (tool-call events are added with the agent)."""


class SpeechToText(ABC):
    @abstractmethod
    async def transcribe(self, audio: bytes, language: str | None = None) -> str: ...


class TextToSpeech(ABC):
    @abstractmethod
    async def synthesize(self, text: str, language: str) -> bytes: ...


class Translator(ABC):
    @abstractmethod
    async def translate(self, text: str, source: str, target: str) -> str: ...
