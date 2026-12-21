"""Bearer-token check for /mcp, using the same token table as the REST API."""

from mcp.server.auth.provider import AccessToken, TokenVerifier

from app.db.session import get_sessionmaker
from app.modules.auth.service import verify_token


class DbTokenVerifier(TokenVerifier):
    async def verify_token(self, token: str) -> AccessToken | None:
        async with get_sessionmaker()() as session:
            principal = await verify_token(session, token)
        if principal is None:
            return None
        # Tools read the caller from get_access_token().subject.
        user_id = str(principal.user_id)
        return AccessToken(token=token, client_id=user_id, subject=user_id, scopes=[])
