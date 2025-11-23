from typing import Annotated
from fastapi import APIRouter, HTTPException, Request, Depends, File, UploadFile, Form
from app.core.services.jobs import add_album, process_album_imgs, process_image, update_album_imgs_url
from app.core.dependencies.auth_dep import require_token
from app.core.services.scrapper import get_imgs_from_albums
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

