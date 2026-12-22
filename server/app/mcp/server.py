"""Twiggy MCP server (Streamable HTTP), mounted into the FastAPI app at /mcp.

The eight tools (search_restaurants, get_menu, add_to_cart, view_cart, preview_order,
place_order, track_order, cancel_order) go in app/mcp/tools/ and must call the same
service layer as the REST API in app/modules/.
"""

from mcp.server import MCPServer
from mcp.server.auth.settings import AuthSettings
from mcp.server.mcpserver.exceptions import ToolError
from mcp.server.transport_security import TransportSecuritySettings
from pydantic import AnyHttpUrl, ValidationError

from app.core.config import settings
from app.mcp.auth import DbTokenVerifier
from app.mcp.tools.commerce import register, tool_error


class TwiggyMCP(MCPServer):
    async def call_tool(self, name, arguments, context=None):
        """Argument (input schema) errors become the same JSON error shape, code E_VALIDATION."""
        try:
            return await super().call_tool(name, arguments, context)
        except ToolError as exc:
            if not isinstance(exc.__cause__, ValidationError):
                raise
            errors = [
                {"field": ".".join(map(str, e["loc"])), "message": e["msg"]}
                for e in exc.__cause__.errors()
            ]
            return tool_error("E_VALIDATION", "Invalid arguments.", {"errors": errors})


mcp = TwiggyMCP(
    "Twiggy",
    instructions=(
        "This server is hosted on Render's free plan, which sleeps after about 15 minutes idle. "
        "The first request after that can take up to about a minute while the server wakes up. "
        "Wait or retry that request instead of treating the delay as a failure."
    ),
    token_verifier=DbTokenVerifier(),
    # Tokens come from our own API, not an OAuth server. With no resource_server_url the SDK
    # publishes no OAuth metadata, so issuer_url is never shown to clients.
    auth=AuthSettings(issuer_url=AnyHttpUrl("http://localhost"), resource_server_url=None),
)
register(mcp)

# Create the ASGI app first: it builds mcp.session_manager, which main.py runs in its lifespan.
mcp_app = mcp.streamable_http_app(
    # Sessionless for 2025-era clients too, so any instance can answer any request.
    stateless_http=True,
    transport_security=TransportSecuritySettings(
        allowed_hosts=settings.mcp_allowed_host_list,
        allowed_origins=settings.mcp_allowed_origin_list,
    ),
)
