from fastapi import APIRouter

from .health_router import router as health_router
from .utils_router import router as utils_router
from .main_router import router as main_router
from .admin_router import router as admin_router

router = APIRouter(prefix="/api")
router.include_router(health_router)
router.include_router(utils_router)
router.include_router(main_router)
router.include_router(admin_router)