import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import StreamingResponse
from pydantic_ai import UsageLimits
from pydantic_ai.messages import ModelResponse
from pydantic_ai.ui.vercel_ai import VercelAIAdapter
from pydantic_ai.ui.vercel_ai.response_types import DataChunk
from sqlalchemy.ext.asyncio import AsyncSession

from app.agent.conversation import store
from app.agent.guardrails.gates import MAX_TOOL_CALLS, Turn
from app.agent.memory.usual import usual
from app.agent.orchestration.genie import agent
from app.agent.prompts.genie import turn_facts
from app.ai import providers
from app.api.dependencies.auth import require_user
from app.db.session import get_session
from app.modules.auth.service import Principal
from app.modules.carts.service import view_cart
from app.modules.users.service import get_profile
from app.schemas.chats import ChatOut

router = APIRouter(tags=["chat"])

SDK_VERSION = 7  # the web client uses AI SDK 7 (`ai` / `@ai-sdk/react`)
REPLAY_TURNS = 100  # newest turns returned when reopening a chat


@router.get("/chats")
async def list_chats(
    limit: int = Query(20, ge=1, le=50),
    principal: Principal = Depends(require_user),
    session: AsyncSession = Depends(get_session),
) -> list[ChatOut]:
    """The caller's chats that have messages, most recently active first."""
    return await store.list_chats(session, principal.user_id, limit)


@router.get("/chats/{chat_id}/messages")
async def chat_messages(
    chat_id: str,
    principal: Principal = Depends(require_user),
    session: AsyncSession = Depends(get_session),
) -> list[dict]:
    """The chat's last REPLAY_TURNS turns as AI SDK UI messages (text and tool parts).
    Another user's chat id is 404."""
    session_id = await store.owned_session(session, principal.user_id, chat_id)
    messages = await store.history(session, session_id, REPLAY_TURNS)
    out: list[dict] = []
    for m in VercelAIAdapter.dump_messages(messages, sdk_version=SDK_VERSION):
        message = m.model_dump(mode="json", by_alias=True, exclude_none=True)
        if message["role"] == "system":  # our per-turn instructions, never shown
            continue
        if out and message["role"] == out[-1]["role"] == "assistant":
            out[-1]["parts"] += message["parts"]  # one bubble per turn, as the live stream shows
        else:
            out.append(message)
    return out


def _usage(turn: Turn, messages) -> dict:
    """Tokens per model for this turn, so the eval runner can price it."""
    by_model: dict[str, dict[str, int]] = {}
    for m in messages:
        if isinstance(m, ModelResponse):
            row = by_model.setdefault(m.model_name or "unknown", {"input": 0, "output": 0})
            row["input"] += m.usage.input_tokens
            row["output"] += m.usage.output_tokens
    return {"tool_calls": turn.tool_calls, "models": by_model}


@router.post("/chat", response_class=StreamingResponse)
async def chat(
    request: Request,
    principal: Principal = Depends(require_user),
    session: AsyncSession = Depends(get_session),
) -> StreamingResponse:
    """Genie. Body: the AI SDK UI chat request (`id` is the chat's UUID). The reply streams as the
    AI SDK UI message stream: text, tool parts, `data-cart`, `data-order` and `data-usage`.
    History is kept on the server, so only the newest client message is used."""
    adapter = await VercelAIAdapter.from_request(
        request, agent=agent, sdk_version=SDK_VERSION, manage_message_history="server"
    )
    user_id = principal.user_id
    session_id = await store.open_session(session, user_id, adapter.run_input.id)
    holder = await store.lock(session_id)
    try:
        # Extra field from the web client's reasoning switch; Starlette caches the body.
        body = await request.json()
        model, capabilities = providers.chat_setup(body.get("reasoning") is True)  # off by default
        turn = Turn(user_id, session_id, uuid.uuid4(), datetime.now(UTC))
        profile = await get_profile(session, user_id)
        last = (body.get("messages") or [{}])[-1]
        parts = last.get("parts", [])
        latest = " ".join(p.get("text", "") for p in parts if p.get("type") == "text")
        facts = turn_facts(
            profile,
            await view_cart(session, user_id),
            await usual(session, user_id),
            latest=latest,
        )
        past = await store.history(session, session_id)
        await session.commit()  # view_cart locked the cart row; the tools need it
    except BaseException:
        await holder.close()
        raise

    async def on_complete(result):
        # The user's message is part of the run's history, so new_messages() leaves it out.
        # shortcut: assumes the run continues all of `past` (no regenerate/edit, which the web
        # client never sends); use the adapter's conversation_store if that changes.
        new = result.all_messages()[len(past) :]
        await store.save(session_id, turn.turn_id, new)
        yield DataChunk(type="data-usage", data=_usage(turn, new))

    async def stream():
        try:
            async for chunk in adapter.run_stream(
                message_history=past,
                deps=turn,
                model=model,
                capabilities=capabilities,
                instructions=facts,
                usage_limits=UsageLimits(request_limit=MAX_TOOL_CALLS + 4),
                on_complete=on_complete,
            ):
                yield chunk
        finally:
            await holder.close()  # releases the chat lock, also when the client disconnects

    return adapter.streaming_response(stream())
