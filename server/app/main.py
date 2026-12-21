from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import api_router
from app.core.config import settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging
from app.mcp.server import mcp, mcp_app

configure_logging()


@asynccontextmanager
async def lifespan(_: FastAPI):
    async with mcp.session_manager.run():
        yield


app = FastAPI(title="Twiggy Genie", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    # Browser MCP clients (Inspector UI) need CORS on /mcp too; auth is bearer-only, no cookies.
    allow_origins=list(dict.fromkeys(settings.cors_origin_list + settings.mcp_allowed_origin_list)),
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["mcp-session-id"],
)
register_exception_handlers(app)
app.include_router(api_router)
# mcp_app serves the endpoint at /mcp and checks bearer tokens itself;
# mounted last so it never shadows /api routes.
app.mount("/", mcp_app)
