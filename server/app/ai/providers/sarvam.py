"""Sarvam AI (primary): chat through its OpenAI-compatible /v2 API, Saaras speech-to-text,
Bulbul text-to-speech and embeddinggemma-2 embeddings. All Sarvam calls and its key live here."""

import base64

import httpx
from pydantic_ai.models.openai import OpenAIChatModel
from pydantic_ai.profiles.openai import OpenAIModelProfile
from pydantic_ai.providers.openai_compatible import OpenAICompatibleProvider
from pydantic_ai.settings import ModelSettings

from app.ai.providers.base import MAX_TOKENS, TIMEOUT_SECONDS
from app.core.config import settings
from app.core.exceptions import UnavailableError

API = "https://api.sarvam.ai"


def chat_model(reasoning: bool = False) -> OpenAIChatModel | None:
    """reasoning=False sends reasoning_effort="none" (checked live: 0 reasoning tokens)."""
    if not settings.sarvam_api_key:
        return None
    provider = OpenAICompatibleProvider(
        "sarvam",
        base_url=f"{API}/v2",
        api_key=settings.sarvam_api_key,
        # Sarvam takes max_tokens (not max_completion_tokens) and no strict tool schemas.
        profile=OpenAIModelProfile(
            openai_chat_supports_max_completion_tokens=False,
            openai_supports_strict_tool_definition=False,
        ),
    )
    return OpenAIChatModel(
        settings.sarvam_model,
        provider=provider,
        settings=ModelSettings(
            temperature=0,
            max_tokens=MAX_TOKENS,
            timeout=TIMEOUT_SECONDS,
            **({} if reasoning else {"extra_body": {"reasoning_effort": "none"}}),
        ),
    )


def _headers() -> dict[str, str]:
    if not settings.sarvam_api_key:
        raise UnavailableError("Voice is not configured on this server.", "E_AI_NOT_CONFIGURED")
    return {"api-subscription-key": settings.sarvam_api_key}


def _raise_for(response: httpx.Response) -> None:
    if response.is_success:
        return
    # Never echo the provider body: it can hold request details. The status is enough to act on.
    raise UnavailableError(
        "The voice service refused the request.",
        "E_VOICE_PROVIDER",
        {"provider_status": response.status_code},
    )


async def embed(texts: list[str]) -> tuple[list[list[float]], int]:
    """embeddinggemma-2 vectors (768-d, unit length) in input order, and the prompt tokens used.
    Callers add the task prefixes the model expects ("task: search result | query: ...")."""
    payload = {"model": settings.sarvam_embed_model, "input": texts}
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.post(f"{API}/v2/embeddings", headers=_headers(), json=payload)
    except httpx.HTTPError:
        raise UnavailableError("The embedding service is unavailable.", "E_EMBEDDINGS") from None
    if not response.is_success:  # never echo the provider body
        raise UnavailableError(
            "The embedding service is unavailable.",
            "E_EMBEDDINGS",
            {"provider_status": response.status_code},
        )
    try:
        body = response.json()
        vectors = [d["embedding"] for d in sorted(body["data"], key=lambda d: d["index"])]
        tokens = body.get("usage", {}).get("prompt_tokens", 0)
    except (ValueError, KeyError, TypeError):
        raise UnavailableError("The embedding service is unavailable.", "E_EMBEDDINGS") from None
    if len(vectors) != len(texts):
        raise UnavailableError("The embedding service is unavailable.", "E_EMBEDDINGS")
    return vectors, tokens


async def transcribe(audio: bytes, filename: str, content_type: str, language: str | None) -> dict:
    """Saaras speech-to-text. Returns {transcript, language_code}."""
    data = {"model": settings.sarvam_stt_model, "language_code": language or "unknown"}
    # Browsers send "audio/webm;codecs=opus"; Sarvam accepts only the bare type ("audio/webm").
    content_type = content_type.split(";")[0].strip() or "application/octet-stream"
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT_SECONDS) as client:
            response = await client.post(
                f"{API}/speech-to-text",
                headers=_headers(),
                data=data,
                files={"file": (filename, audio, content_type)},
            )
    except httpx.HTTPError:
        raise UnavailableError("The voice service is unreachable.", "E_VOICE_PROVIDER") from None
    _raise_for(response)
    body = response.json()
    return {"transcript": body.get("transcript", ""), "language_code": body.get("language_code")}


async def synthesize(text: str, language: str) -> bytes:
    """Bulbul text-to-speech. Returns WAV bytes."""
    payload = {"text": text, "language_code": language, "model": settings.sarvam_tts_model}
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT_SECONDS) as client:
            response = await client.post(f"{API}/text-to-speech", headers=_headers(), json=payload)
    except httpx.HTTPError:
        raise UnavailableError("The voice service is unreachable.", "E_VOICE_PROVIDER") from None
    _raise_for(response)
    return base64.b64decode("".join(response.json().get("audios", [])))
