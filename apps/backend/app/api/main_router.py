from typing import Annotated
from fastapi import APIRouter, HTTPException, Request, Depends, File, UploadFile, Form
from app.core.services.jobs import update_user_face
from app.core.dependencies.auth_dep import require_token
import logging
import asyncio

logger = logging.getLogger(__name__)

router = APIRouter(tags=["utils"])

@router.post("/upload/face", dependencies=[Depends(require_token)])
async def upload_face(
    upsert_face_centroid: bool = Form(True),
    file: UploadFile = File(...),
    user_id: str = Form(...)
):
    contents = await file.read()
    try:
        result = await update_user_face(user_id, contents, is_upsert_face_centroid=upsert_face_centroid)
    
        if result:
            return {
                "success": True,
                "data": result,
                "message": "File uploaded successfully",
            }
    except ValueError as e: # TODO: Change type wrong execption type
        logger.error(f"ValueError processing face image for user {user_id}: {e}")
        raise HTTPException(status_code=400, detail="Failed to process the face image")

    raise HTTPException(status_code=400, detail="Failed to process the face image")
