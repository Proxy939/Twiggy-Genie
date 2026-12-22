import logging

from fastapi import APIRouter, HTTPException
from sqlalchemy import text

from app.db.session import get_engine

log = logging.getLogger(__name__)
router = APIRouter(tags=["health"])


@router.get("/health")
async def health() -> dict[str, str]:
    """Liveness probe. Does not touch the database."""
    return {"status": "ok"}


@router.get("/health/ready")
async def ready() -> dict[str, str]:
    """Readiness probe. Fails with 503 when PostgreSQL is unreachable."""
    try:
        async with get_engine().connect() as conn:
            await conn.execute(text("SELECT 1"))
    except Exception as exc:
        # Type and message only (asyncpg errors don't carry the password); shows in host logs.
        log.warning("readiness check failed: %s: %s", type(exc).__name__, exc)
        raise HTTPException(status_code=503, detail="database unavailable") from exc
    return {"status": "ok", "database": "ok"}
