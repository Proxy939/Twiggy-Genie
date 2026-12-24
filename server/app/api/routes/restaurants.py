from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.dependencies.auth import require_user
from app.db.session import get_session
from app.modules.auth.service import Principal
from app.modules.search import service
from app.schemas.catalog import SearchOut

router = APIRouter(prefix="/restaurants", tags=["catalog"])


@router.get("")
async def search_restaurants(
    q: str | None = Query(default=None, max_length=100),
    city: str | None = None,
    cuisine: str | None = Query(default=None, max_length=40),
    max_price: int | None = Query(default=None, ge=1),
    min_rating: float | None = Query(default=None, ge=0, le=5),
    max_eta_minutes: int | None = Query(default=None, ge=1),
    min_spice: int | None = Query(default=None, ge=0, le=5),
    veg_only: bool = False,
    open_only: bool = True,
    limit: int = Query(default=8, ge=1, le=20),
    recommend: bool = Query(
        default=False,
        description="Also return top_pick and alternatives (Genie's ranked shortlist). "
        "Browsing screens leave it off.",
    ),
    principal: Principal = Depends(require_user),
    session: AsyncSession = Depends(get_session),
) -> SearchOut:
    return await service.search_restaurants(
        session,
        principal.user_id,
        query=q,
        city=city,
        cuisine=cuisine,
        max_price=max_price,
        min_rating=min_rating,
        max_eta_minutes=max_eta_minutes,
        min_spice=min_spice,
        veg_only=veg_only,
        open_only=open_only,
        limit=limit,
        recommend=recommend,
    )
