import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.dependencies.auth import require_user
from app.db.session import get_session
from app.modules.auth.service import Principal
from app.modules.carts import group
from app.schemas.carts import GroupCartOut, GroupItemIn, JoinIn, JoinOut, QuantityIn, ShareOut

router = APIRouter(tags=["group"])


@router.post("/cart/share")
async def share_cart(
    principal: Principal = Depends(require_user), session: AsyncSession = Depends(get_session)
) -> ShareOut:
    return await group.share_cart(session, principal.user_id)


@router.delete("/cart/share", status_code=204)
async def revoke_share(
    principal: Principal = Depends(require_user), session: AsyncSession = Depends(get_session)
) -> None:
    await group.revoke_share(session, principal.user_id)


@router.get("/cart/group")
async def my_group(
    principal: Principal = Depends(require_user), session: AsyncSession = Depends(get_session)
) -> GroupCartOut:
    return await group.my_group(session, principal.user_id)


@router.post("/group/join")
async def join_cart(
    body: JoinIn,
    principal: Principal = Depends(require_user),
    session: AsyncSession = Depends(get_session),
) -> JoinOut:
    return await group.join_cart(session, principal.user_id, body.token)


@router.get("/group/{cart_id}")
async def view_group(
    cart_id: uuid.UUID,
    principal: Principal = Depends(require_user),
    session: AsyncSession = Depends(get_session),
) -> GroupCartOut:
    return await group.view_group(session, principal.user_id, cart_id)


@router.post("/group/{cart_id}/items")
async def add_group_item(
    cart_id: uuid.UUID,
    body: GroupItemIn,
    principal: Principal = Depends(require_user),
    session: AsyncSession = Depends(get_session),
) -> GroupCartOut:
    return await group.add_group_item(
        session, principal.user_id, cart_id, body.dish_id, body.quantity
    )


@router.patch("/group/{cart_id}/items/{dish_id}")
async def update_group_item(
    cart_id: uuid.UUID,
    dish_id: str,
    body: QuantityIn,
    principal: Principal = Depends(require_user),
    session: AsyncSession = Depends(get_session),
) -> GroupCartOut:
    return await group.update_group_item(
        session, principal.user_id, cart_id, dish_id, body.quantity
    )


@router.delete("/group/{cart_id}/items/{dish_id}")
async def remove_group_item(
    cart_id: uuid.UUID,
    dish_id: str,
    principal: Principal = Depends(require_user),
    session: AsyncSession = Depends(get_session),
) -> GroupCartOut:
    return await group.remove_group_item(session, principal.user_id, cart_id, dish_id)
