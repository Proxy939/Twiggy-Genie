import asyncio
import time

from fastapi import APIRouter, Depends, Request
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.dependencies.auth import require_user
from app.db.session import get_session, get_sessionmaker
from app.modules.auth.service import Principal
from app.modules.orders import service
from app.schemas.orders import OrderOut, PlaceOrderIn, PreviewOut

router = APIRouter(prefix="/orders", tags=["orders"])

POLL_SECONDS = 3
HEARTBEAT_SECONDS = 15


@router.post("/preview")
async def preview_order(
    principal: Principal = Depends(require_user), session: AsyncSession = Depends(get_session)
) -> PreviewOut:
    return await service.preview_order(session, principal.user_id)


@router.post("", status_code=201)
async def place_order(
    body: PlaceOrderIn,
    principal: Principal = Depends(require_user),
    session: AsyncSession = Depends(get_session),
) -> OrderOut:
    return await service.place_order(
        session,
        principal.user_id,
        body.confirmation_id,
        body.confirm_high_value,
        body.confirm_over_budget,
    )


@router.get("")
async def list_orders(
    principal: Principal = Depends(require_user), session: AsyncSession = Depends(get_session)
) -> list[OrderOut]:
    return await service.list_orders(session, principal.user_id)


@router.get("/{order_id}")
async def track_order(
    order_id: str,
    principal: Principal = Depends(require_user),
    session: AsyncSession = Depends(get_session),
) -> OrderOut:
    return await service.track_order(session, principal.user_id, order_id)


@router.post("/{order_id}/cancel")
async def cancel_order(
    order_id: str,
    principal: Principal = Depends(require_user),
    session: AsyncSession = Depends(get_session),
) -> OrderOut:
    return await service.cancel_order(session, principal.user_id, order_id)


@router.get("/{order_id}/events", response_class=StreamingResponse)
async def order_events(
    order_id: str,
    request: Request,
    principal: Principal = Depends(require_user),
    session: AsyncSession = Depends(get_session),
) -> StreamingResponse:
    """SSE: an `order` event whenever the computed status changes, a heartbeat every 15 s.
    Status is recomputed from the database, so any instance can serve the stream."""
    await service.track_order(session, principal.user_id, order_id)  # 404 before streaming

    async def stream():
        last_status, last_beat = None, time.monotonic()
        while not await request.is_disconnected():
            async with get_sessionmaker()() as poll:
                order = await service.track_order(poll, principal.user_id, order_id)
            if order.status != last_status:
                last_status = order.status
                yield f"event: order\ndata: {order.model_dump_json()}\n\n"
                if order.status in ("DELIVERED", "CANCELLED"):
                    return
            elif time.monotonic() - last_beat >= HEARTBEAT_SECONDS:
                yield ": heartbeat\n\n"
                last_beat = time.monotonic()
            await asyncio.sleep(POLL_SECONDS)

    return StreamingResponse(
        stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
