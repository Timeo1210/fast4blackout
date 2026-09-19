"""
Admin routes behind the backend token.

They are called server-side by the frontend's server functions, never from the
browser, so the backend token stays out of the client bundle.
"""

import logging
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.core.dependencies.auth_dep import require_token
from app.core.services import job_logs
from app.core.services.cookies import check_cookies_session, get_scraper_cookies, normalize_cookies
from app.core.services.db import (
    activate_fb_account,
    create_task,
    delete_album,
    delete_album_imgs,
    delete_fb_account,
    get_task,
    insert_album,
    update_task,
    upsert_fb_account,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_token)])


class QueueAlbumRequest(BaseModel):
    name: str
    facebook_url: str


@router.post("/albums")
async def queue_album(body: QueueAlbumRequest):
    """Create the album and queue it, without waiting for the pipeline to run."""
    album = await insert_album({'name': body.name, 'album_url': body.facebook_url})
    if not album:
        raise HTTPException(status_code=500, detail="Could not create the album.")

    task = await create_task(album['id'])
    if not task:
        await delete_album(album['id'])
        raise HTTPException(status_code=500, detail="Could not queue the album for processing.")

    logger.info(f"Album {album['id']} '{body.name}' queued as task {task['id']}")
    return {"success": True, "data": {"album": album, "task": task}}


@router.get("/tasks/{task_id}/logs")
async def get_task_logs(task_id: int, since: int = 0):
    """
    Incremental log lines for a task, plus its current status.

    Pass the returned cursor back as `since` to get only what is new. Lines live
    in the backend's memory, so a task processed before the last restart returns
    an empty list with `live: false` — its outcome is on the task row.
    """
    task = await get_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")

    lines, cursor = job_logs.get_lines(task_id, since)
    return {
        "success": True,
        "data": {
            "status": task['status'],
            "last_error": task['last_error'],
            "live": job_logs.has_buffer(task_id),
            "lines": lines,
            "cursor": cursor,
        },
    }


@router.post("/tasks/{task_id}/retry")
async def retry_task(task_id: int):
    """
    Queue a task again, dropping the images inserted by the failed run first so
    the pipeline does not insert them a second time.
    """
    task = await get_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    if task['status'] == 'running':
        raise HTTPException(status_code=409, detail="This album is already being processed.")

    await delete_album_imgs(task['album_id'])
    updated = await update_task(task_id, {
        'status': 'queued',
        'last_error': None,
        'leased_until': None,
        'worker_id': None,
    })
    if not updated:
        raise HTTPException(status_code=500, detail="Could not re-queue the task.")

    logger.info(f"Task {task_id} (album {task['album_id']}) re-queued")
    return {"success": True, "data": updated}


@router.delete("/albums/{album_id}")
async def remove_album(album_id: int):
    """Delete an album with its images and tasks."""
    if not await delete_album(album_id):
        raise HTTPException(status_code=500, detail="Could not delete the album.")
    logger.info(f"Album {album_id} deleted")
    return {"success": True}


class UpdateCookiesRequest(BaseModel):
    name: str
    cookies: List[dict]


@router.post("/cookies")
async def update_cookies(body: UpdateCookiesRequest):
    """Replace an account's cookies and report whether Facebook still accepts them."""
    cookies = normalize_cookies(body.cookies)
    account = await upsert_fb_account(body.name, cookies)
    if not account:
        raise HTTPException(status_code=500, detail="Could not save the cookies.")

    logger.info(f"Cookies updated for account '{body.name}' ({len(cookies)} cookies)")
    return {"success": True, "data": {"account_id": account['id'], "check": await check_cookies_session(cookies)}}


@router.post("/cookies/check")
async def check_cookies():
    """Check the cookies the scraper would use right now."""
    return {"success": True, "data": await check_cookies_session(await get_scraper_cookies())}


@router.post("/cookies/{account_id}/activate")
async def activate_account(account_id: str):
    """Make this account the one the scraper browses with."""
    account = await activate_fb_account(account_id)
    if not account:
        raise HTTPException(status_code=500, detail="Could not activate the account.")

    logger.info(f"Facebook account '{account['name']}' is now the active one")
    return {"success": True, "data": {"check": await check_cookies_session(normalize_cookies(account['cookies_json'] or []))}}


@router.delete("/cookies/{account_id}")
async def remove_account(account_id: str):
    """Delete an account with its cookies."""
    if not await delete_fb_account(account_id):
        raise HTTPException(status_code=500, detail="Could not delete the account.")
    logger.info(f"Facebook account {account_id} deleted")
    return {"success": True}
