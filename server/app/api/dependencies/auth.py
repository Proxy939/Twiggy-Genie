from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AuthError
from app.db.session import get_session
from app.modules.auth.service import Principal, verify_token

_bearer = HTTPBearer(auto_error=False)


async def require_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    session: AsyncSession = Depends(get_session),
) -> Principal:
    principal = await verify_token(session, credentials.credentials) if credentials else None
    if principal is None:
        raise AuthError("Missing, expired or revoked bearer token.")
    return principal
