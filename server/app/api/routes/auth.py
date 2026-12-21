from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.dependencies.auth import require_user
from app.core.rate_limit import RateLimiter
from app.db.session import get_session
from app.modules.auth import service
from app.modules.auth.service import Principal
from app.schemas.auth import LoginIn, SessionOut, SignupIn

router = APIRouter(prefix="/auth", tags=["auth"])
# Brute-force protection on login, not a usage cap.
_login_per_ip = RateLimiter(limit=30, window_seconds=60)
_login_per_email = RateLimiter(limit=10, window_seconds=60)


@router.post("/signup", status_code=201)
async def signup(body: SignupIn, session: AsyncSession = Depends(get_session)) -> SessionOut:
    return await service.signup(session, body)


@router.post("/login")
async def login(
    body: LoginIn, request: Request, session: AsyncSession = Depends(get_session)
) -> SessionOut:
    _login_per_ip.check(request.client.host if request.client else "unknown")
    _login_per_email.check(body.email)
    return await service.login(session, body.email, body.password)


@router.post("/logout", status_code=204)
async def logout(
    principal: Principal = Depends(require_user), session: AsyncSession = Depends(get_session)
) -> Response:
    await service.revoke_token(session, principal.user_id, principal.token_id)
    return Response(status_code=204)
