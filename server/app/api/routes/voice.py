from typing import Literal

from fastapi import APIRouter, Depends, File, Form, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.providers import sarvam
from app.api.dependencies.auth import require_user
from app.core import usage_caps
from app.core.exceptions import RateLimitedError, RuleError
from app.db.session import get_session
from app.modules.auth.service import Principal

router = APIRouter(tags=["voice"])

MAX_AUDIO_BYTES = 5 * 1024 * 1024  # Sarvam's REST endpoint takes clips under 30 s

Language = Literal[
    "bn-IN",
    "en-IN",
    "gu-IN",
    "hi-IN",
    "kn-IN",
    "ml-IN",
    "mr-IN",
    "od-IN",
    "pa-IN",
    "ta-IN",
    "te-IN",
]


async def _voice_allowed(session: AsyncSession, principal: Principal) -> None:
    if not await usage_caps.allow(session, principal.user_id, "voice"):
        raise RateLimitedError(
            "Genie voice has used today's limit. Use the browser voice or type.", "E_VOICE_LIMIT"
        )


class TranscriptOut(BaseModel):
    transcript: str
    language_code: str | None


class TtsIn(BaseModel):
    text: str = Field(min_length=1, max_length=2500)
    language: Language = "en-IN"


@router.post("/voice/transcribe")
async def transcribe(
    file: UploadFile = File(description="Recorded audio (webm, ogg, wav, mp3, ...), under 30 s."),
    language: Language | None = Form(default=None, description="Empty: auto-detect."),
    principal: Principal = Depends(require_user),
    session: AsyncSession = Depends(get_session),
) -> TranscriptOut:
    """Speech to text with Sarvam Saaras. Feed the transcript to /api/chat as a user message."""
    audio = await file.read(MAX_AUDIO_BYTES + 1)
    if not audio or len(audio) > MAX_AUDIO_BYTES:
        raise RuleError("Send between 1 byte and 5 MB of audio.", "E_VALIDATION")
    await _voice_allowed(session, principal)
    result = await sarvam.transcribe(
        audio, file.filename or "audio", file.content_type or "application/octet-stream", language
    )
    return TranscriptOut(**result)


@router.post(
    "/tts",
    response_class=Response,
    responses={200: {"content": {"audio/wav": {}}, "description": "WAV audio"}},
)
async def tts(
    body: TtsIn,
    principal: Principal = Depends(require_user),
    session: AsyncSession = Depends(get_session),
) -> Response:
    """Text to speech with Sarvam Bulbul ("Genie voice"). On a 503 the client falls back to the
    browser's own voice."""
    await _voice_allowed(session, principal)
    return Response(await sarvam.synthesize(body.text, body.language), media_type="audio/wav")
