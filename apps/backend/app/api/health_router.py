from typing import Annotated
from fastapi import APIRouter, Request, Depends, File, UploadFile, Form
from app.core.services.jobs import add_album, process_album_imgs, process_image, update_album_imgs_url, update_user_face
from app.core.dependencies.auth_dep import require_token
from app.core.services.scrapper import get_imgs_from_albums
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

@router.post("/upload/face", dependencies=[Depends(require_token)])
async def upload_face(
    file: UploadFile = File(...),
    user_id: str = Form(...)
):
    contents = await file.read()
    try:
        result = await update_user_face(user_id, contents)
        print("Result from process_face_image:", result)
    
        if result:
            return {
                "success": True,
                "message": "File uploaded successfully",
            }
    except ValueError as e: # TODO: Change type wrong execption type
        print("VALUEERROR PRINT")
        return {
            "success": False,
            "message": e,
        }

    return {
        "success": False,
        "message": "Failed to process the face image",
    }

@router.get("/add-album-with-process")
async def add_album_with_process(name: str, album_url: str):
    logger.info(f"Adding album with name: {name} and URL: {album_url}")
    album = await add_album({"name": name, "album_url": album_url})

    logger.info(f"Album added with ID: {album['id']}, now processing images...")
    await process_album_imgs(album_id=album['id'])


    return {"success": True, "message": f"Album '{name}' added and processed.", "data": album}

@router.get("/scraper-test")
async def scraper_test():
    # This is a test endpoint for the scraper functionality

    # imgUrls = get_imgs_from_albums(["https://www.facebook.com/media/set/?set=oa.9796496097053636&type=3"])
    # await update_album_imgs_url(["https://www.facebook.com/media/set/?set=oa.9796496097053636&type=3"])
    # await process_image(img_id="734")
    # await process_album_imgs(album_id="6")
    await update_album_imgs_url()
    # await add_album({
    #     "name": "Banquet Terroir",
    #     "album_url": "https://www.facebook.com/media/set/?set=oa.9796496097053636&type=3"
    # })

    # return {'success': True, 'message': 'Scraper test endpoint', 'data': imgUrls}

# @router.get("/health-private")
# async def health_check_private(
#     request: Request,
#     current_user: Annotated[UserRead, Depends(get_current_user)],
# ):
#     return {'success': True, 'message': 'API is running', 'data': current_user}