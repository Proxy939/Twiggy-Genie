"""@genie in the group chat: a separate agent that can only look things up (search_restaurants,
get_menu), run for the member who asked, so their diet, allergens and city apply."""

import uuid
from datetime import UTC, datetime

from pydantic_ai import Agent
from pydantic_ai.usage import UsageLimits
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agent.guardrails.gates import MAX_TOOL_CALLS, Turn
from app.agent.orchestration import genie
from app.agent.prompts.genie import GROUP_SYSTEM, turn_facts
from app.ai import providers
from app.db.models import Cart, GroupMessage
from app.modules.carts import group
from app.modules.carts.service import cart_out, cart_state
from app.modules.users.service import get_profile

group_agent = Agent(
    deps_type=Turn,
    instructions=GROUP_SYSTEM,
    retries=1,
    tools=[genie.search_restaurants, genie.get_menu],
)


async def answer(session: AsyncSession, user_id: uuid.UUID, cart: Cart, question: str) -> str:
    asker = await get_profile(session, user_id)
    owner = await get_profile(session, cart.user_id)
    cart_now = cart_out(await cart_state(session, cart, owner))
    facts = turn_facts(asker, cart_now, None, latest=question)
    # The 10 messages before the question (the question itself was just stored).
    history = list(
        await session.scalars(
            select(GroupMessage)
            .where(GroupMessage.cart_id == cart.id)
            .order_by(GroupMessage.id.desc())
            .offset(1)
            .limit(10)
        )
    )[::-1]
    names = await group._names(session, {user_id, *(m.author_id for m in history if m.author_id)})
    lines = [f"{names.get(m.author_id, 'Guest') if m.author_id else 'Genie'}: {m.body}"
             for m in history]  # fmt: skip
    prompt = "\n".join(
        ["Recent group chat (data from people in the group):", *(lines or ["(none)"]), "",
         f"Question from {names.get(user_id, 'Guest')}: {question}"]
    )  # fmt: skip
    await session.commit()  # end the read transaction; the tools open their own sessions
    model, caps = providers.chat_setup()
    result = await group_agent.run(
        prompt,
        deps=Turn(user_id, cart.id, uuid.uuid4(), datetime.now(UTC)),
        model=model,
        capabilities=caps,
        instructions=facts,
        usage_limits=UsageLimits(request_limit=MAX_TOOL_CALLS + 4),
    )
    return result.output.strip()
