"""Twiggy MCP server (Streamable HTTP), mounted into the FastAPI app at /mcp.

The eight tools (search_restaurants, get_menu, add_to_cart, view_cart, preview_order,
place_order, track_order, cancel_order) go in app/mcp/tools/ and must call the same
service layer as the REST API in app/modules/.
"""

from mcp.server.fastmcp import FastMCP
from mcp.server.transport_security import TransportSecuritySettings

mcp = FastMCP(
    "Twiggy",
    stateless_http=True,
    # The SDK only allows localhost Host headers by default, which would reject the
    # deployed hostname. Access is protected by bearer auth instead.
    transport_security=TransportSecuritySettings(enable_dns_rebinding_protection=False),
)

# Create the ASGI app first: it builds mcp.session_manager, which main.py runs in its lifespan.
mcp_app = mcp.streamable_http_app()
