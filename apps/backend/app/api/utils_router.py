from typing import Annotated, List
from fastapi import APIRouter, HTTPException, Request, Depends, File, UploadFile, Form
from pydantic import BaseModel
from app.core.services.jobs import add_album, add_album_with_minio, process_album_imgs, process_image, update_album_imgs_url
from app.core.dependencies.auth_dep import require_token
from app.core.services.cookies import DEFAULT_FB_ACCOUNT_NAME, normalize_cookies
from app.core.services.db import upsert_fb_account
from app.core.services.scrapper import get_imgs_from_albums
from app.config.env_config import config
import logging
import asyncio

logger = logging.getLogger(__name__)

router = APIRouter(tags=["utils"])

@router.get("/add-album-with-process", dependencies=[Depends(require_token)])
async def add_album_with_process(name: str, album_url: str):
    logger.info(f"Adding album with name: {name} and URL: {album_url}")
    album = await add_album({"name": name, "album_url": album_url})

    logger.info(f"Album added with ID: {album['id']}, now processing images...")
    await process_album_imgs(album_id=album['id'])


    return {"success": True, "message": f"Album '{name}' added and processed.", "data": album}

@router.get("/update-album-imgs", dependencies=[Depends(require_token)])
async def update_album_imgs(album_url: str):
    logger.info(f"Updating album images for URL: {album_url}")
    await update_album_imgs_url(album_urls=[album_url])
    return {"success": True, "message": f"Album '{album_url}' updated successfully."}

@router.get("/process-album-imgs", dependencies=[Depends(require_token)])
async def process_album_imgs_route(album_id: str, start_img_id: int = None, use_minio: bool = False, allow_face_count_increase: bool = False, allow_face_count_decrease: bool = False):
    """
    Process images in an album.

    Args:
        album_id (str): The ID of the album to process.
        start_img_id (int, optional): The ID to start processing images from.
        use_minio (bool, optional): If True, use MinIO presigned URLs instead of image_url.
        allow_face_count_increase (bool, optional): If True, allow adding new faces when more faces are detected than before.
        allow_face_count_decrease (bool, optional): If True, allow deleting faces when fewer faces are detected than before.
    """
    logger.info(f"Processing album images for album ID: {album_id}, use_minio: {use_minio}, allow_face_count_increase: {allow_face_count_increase}, allow_face_count_decrease: {allow_face_count_decrease}")
    await process_album_imgs(album_id=album_id, start_img_id=start_img_id, use_minio=use_minio, allow_face_count_increase=allow_face_count_increase, allow_face_count_decrease=allow_face_count_decrease)
    return {"success": True, "message": f"Album '{album_id}' images processed successfully."}

@router.get("/scraper-test", dependencies=[Depends(require_token)])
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


class AddAlbumWithMinioRequest(BaseModel):
    name: str
    facebook_url: str

@router.post("/add-album-with-minio", dependencies=[Depends(require_token)])
async def add_album_with_minio_route(body: AddAlbumWithMinioRequest):
    logger.info(f"Adding album with MinIO: name={body.name}, url={body.facebook_url}")
    try:
        album = await add_album_with_minio({"name": body.name, "album_url": body.facebook_url})
        return {"success": True, "message": f"Album '{body.name}' added, uploaded to MinIO, and processed.", "data": album}
    except Exception as e:
        logger.error(f"add-album-with-minio failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


class UpdateScraperCookiesRequest(BaseModel):
    cookies: List[dict]

@router.post("/update-scraper-cookies", dependencies=[Depends(require_token)])
async def update_scraper_cookies(body: UpdateScraperCookiesRequest):
    """
    Update scraper cookies at runtime without restarting the server.

    Persists them on the default Facebook account too: the scraper reads its
    cookies from `fb_accounts` first, so an in-memory update alone would be
    ignored as soon as an account exists.
    """
    logger.info(f"Updating scraper cookies ({len(body.cookies)} cookies received)")
    try:
        cookies = normalize_cookies(body.cookies)
        config.SCRAPER_COOKIES = cookies
        await upsert_fb_account(DEFAULT_FB_ACCOUNT_NAME, cookies)
        logger.info("Scraper cookies updated successfully")
        return {"success": True, "message": f"Scraper cookies updated ({len(cookies)} cookies)."}
    except Exception as e:
        logger.error(f"Failed to update scraper cookies: {e}")
        raise HTTPException(status_code=500, detail=str(e))

