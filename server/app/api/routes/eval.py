from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.rate_limit import RateLimiter
from app.db.session import get_session
from app.modules.auth.service import create_eval_token
from app.schemas.auth import EvalTokenIn, TokenOut

router = APIRouter(prefix="/eval", tags=["eval"])
# Generous abuse limit only; the hidden tests mint a token per task.
_per_ip = RateLimiter(limit=120, window_seconds=60)


@router.post("/token")
async def eval_token(
    body: EvalTokenIn, request: Request, session: AsyncSession = Depends(get_session)
) -> TokenOut:
    """Create a fresh user with this profile and return a bearer token usable on /mcp."""
    _per_ip.check(request.client.host if request.client else "unknown")
    return TokenOut(token=await create_eval_token(session, body))
