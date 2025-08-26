from fastapi import APIRouter

from .health_router import router as health_router

router = APIRouter(prefix="/api")
router.include_router(health_router)