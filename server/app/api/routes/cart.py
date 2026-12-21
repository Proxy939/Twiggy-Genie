from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.dependencies.auth import require_user
from app.db.session import get_session
from app.modules.auth.service import Principal
from app.modules.carts import service
from app.schemas.carts import AddToCartIn, CartOut, QuantityIn

router = APIRouter(prefix="/cart", tags=["cart"])


@router.get("")
async def view_cart(
    principal: Principal = Depends(require_user), session: AsyncSession = Depends(get_session)
) -> CartOut:
    return await service.view_cart(session, principal.user_id)


@router.post("/items")
async def add_to_cart(
    body: AddToCartIn,
    principal: Principal = Depends(require_user),
    session: AsyncSession = Depends(get_session),
) -> CartOut:
    return await service.add_to_cart(
        session, principal.user_id, body.dish_id, body.quantity, body.replace_cart
    )


@router.patch("/items/{dish_id}")
async def update_quantity(
    dish_id: str,
    body: QuantityIn,
    principal: Principal = Depends(require_user),
    session: AsyncSession = Depends(get_session),
) -> CartOut:
    return await service.update_quantity(session, principal.user_id, dish_id, body.quantity)


@router.delete("/items/{dish_id}")
async def remove_item(
    dish_id: str,
    principal: Principal = Depends(require_user),
    session: AsyncSession = Depends(get_session),
) -> CartOut:
    return await service.remove_item(session, principal.user_id, dish_id)


@router.delete("")
async def clear_cart(
    principal: Principal = Depends(require_user), session: AsyncSession = Depends(get_session)
) -> CartOut:
    return await service.clear_cart(session, principal.user_id)
