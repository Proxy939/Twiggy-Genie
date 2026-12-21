from fastapi import APIRouter

from app.api.routes import auth, eval, health, me

api_router = APIRouter(prefix="/api")
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(me.router)
api_router.include_router(eval.router)
