from typing import Annotated
from fastapi import APIRouter, Depends
from app.core.dependencies.auth_dep import require_token
import logging
import asyncio

logger = logging.getLogger(__name__)

router = APIRouter(tags=["health"])

@router.get("/health", tags=["health"])
def health_check():
    logger.debug("Health check performed")
    return {'success': True, 'message': 'API is running', 'data': None}

@router.get("/health2", tags=["health"])
async def health_check2():
    await asyncio.sleep(5)
    logger.debug("Health check 2 performed")
    return {'success': True, 'message': 'API is running', 'data': None}


@router.get("/health-auth", dependencies=[Depends(require_token)])
async def health_auth_check():
    return {'success': True, 'message': 'API is running and you are authenticated', 'data': None}
