from fastapi import APIRouter

from app.api.routes import (
    auth,
    cart,
    chat,
    eval,
    group,
    health,
    me,
    menus,
    orders,
    restaurants,
    voice,
)

api_router = APIRouter(prefix="/api")
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(me.router)
api_router.include_router(eval.router)
api_router.include_router(restaurants.router)
api_router.include_router(menus.router)
api_router.include_router(cart.router)
api_router.include_router(group.router)
api_router.include_router(orders.router)
api_router.include_router(chat.router)
api_router.include_router(voice.router)
