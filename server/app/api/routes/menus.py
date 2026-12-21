from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.dependencies.auth import require_user
from app.db.session import get_session
from app.modules.auth.service import Principal
from app.modules.search import service
from app.schemas.catalog import MenuOut

router = APIRouter(prefix="/restaurants", tags=["catalog"])


@router.get("/{restaurant_id}/menu")
async def get_menu(
    restaurant_id: str,
    principal: Principal = Depends(require_user),
    session: AsyncSession = Depends(get_session),
) -> MenuOut:
    return await service.get_menu(session, principal.user_id, restaurant_id)
