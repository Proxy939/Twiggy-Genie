import uuid

from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.dependencies.auth import require_user
from app.db.session import get_session
from app.modules.auth import service as auth_service
from app.modules.auth.service import Principal
from app.modules.users import service as users_service
from app.schemas.auth import McpTokenOut
from app.schemas.users import MeOut, ProfileUpdate

router = APIRouter(prefix="/me", tags=["me"])


@router.get("")
async def me(
    principal: Principal = Depends(require_user), session: AsyncSession = Depends(get_session)
) -> MeOut:
    return await users_service.get_me(session, principal.user_id)


@router.put("/profile")
async def update_profile(
    body: ProfileUpdate,
    principal: Principal = Depends(require_user),
    session: AsyncSession = Depends(get_session),
) -> MeOut:
    return await users_service.update_profile(session, principal.user_id, body)


@router.post("/tokens", status_code=201)
async def create_mcp_token(
    principal: Principal = Depends(require_user), session: AsyncSession = Depends(get_session)
) -> McpTokenOut:
    """Create a long-lived MCP token for Claude, Cursor or MCP Inspector. Shown only once."""
    return await auth_service.create_mcp_token(session, principal.user_id)


@router.delete("/tokens/{token_id}", status_code=204)
async def revoke_token(
    token_id: uuid.UUID,
    principal: Principal = Depends(require_user),
    session: AsyncSession = Depends(get_session),
) -> Response:
    await auth_service.revoke_token(session, principal.user_id, token_id)
    return Response(status_code=204)
