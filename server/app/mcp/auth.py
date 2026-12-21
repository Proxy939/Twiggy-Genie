"""Bearer-token gate in front of the /mcp endpoint."""

from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send


async def verify_token(token: str) -> bool:
    # Rejects everything until the auth module issues tokens, so /mcp is closed by default.
    return False


class BearerAuthMiddleware:
    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        headers = dict(scope["headers"])
        auth = headers.get(b"authorization", b"").decode()
        scheme, _, token = auth.partition(" ")
        if scheme.lower() != "bearer" or not token or not await verify_token(token):
            response = JSONResponse(
                {"error": "invalid_token"},
                status_code=401,
                headers={"WWW-Authenticate": "Bearer"},
            )
            await response(scope, receive, send)
            return
        await self.app(scope, receive, send)
