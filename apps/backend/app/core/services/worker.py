"""
Background worker that processes queued albums.

One loop runs inside the API process and claims tasks one at a time: scraping
and face detection are heavy enough that running two albums at once would fight
over the same CPU. The task row carries the durable state (queued → running →
done/failed); the live step-by-step output is in job_logs.
"""

import asyncio
import logging
import socket
import uuid

from app.config.env_config import config
from app.core.services import job_logs
from app.core.services.cookies import get_scraper_cookies
from app.core.services.db import (
    claim_next_task,
    fail_stale_running_tasks,
    get_album,
    update_task,
)
from app.core.services.jobs import run_album_minio_pipeline

logger = logging.getLogger(__name__)

WORKER_ID = f"{socket.gethostname()}-{uuid.uuid4().hex[:8]}"

_worker_task: asyncio.Task | None = None


async def run_task(task: dict) -> None:
    """Run one album through the pipeline and record how it went on the task row."""
    task_id = task['id']
    album_id = task['album_id']

    job_logs.start_task_log(task_id)
    token = job_logs.current_task_id.set(task_id)
    try:
        album = await get_album(album_id)
        if not album:
            raise ValueError(f"Album {album_id} no longer exists.")

        album_url = album.get('album_url')
        if not album_url:
            raise ValueError(f"Album {album_id} has no album_url to scrape.")

        logger.info(f"Starting album {album_id} — '{album['name']}' (attempt {task['attempts']})")
        cookies = await get_scraper_cookies()
        await run_album_minio_pipeline(album, album_url, cookies=cookies)

        await update_task(task_id, {'status': 'done', 'last_error': None, 'leased_until': None})
        logger.info(f"Album {album_id} processed successfully.")
    except Exception as e:
        logger.error(f"Album {album_id} failed: {e}")
        await update_task(task_id, {
            'status': 'failed',
            'last_error': str(e)[:2000],
            'leased_until': None,
        })
    finally:
        job_logs.current_task_id.reset(token)


async def worker_loop() -> None:
    logger.info(f"Album worker {WORKER_ID} started (poll every {config.RF_WORKER_POLL_SECONDS}s)")

    # Anything still marked running belongs to a previous process that died.
    interrupted = await fail_stale_running_tasks(include_leased=True)
    if interrupted:
        logger.warning(f"Marked {len(interrupted)} interrupted task(s) as failed on startup")

    while True:
        try:
            task = await claim_next_task(WORKER_ID, config.RF_LEASE_MINUTES)
            if task:
                await run_task(task)
                continue
            await fail_stale_running_tasks()
        except asyncio.CancelledError:
            logger.info("Album worker stopping")
            raise
        except Exception as e:
            logger.error(f"Album worker loop error: {e}")

        await asyncio.sleep(config.RF_WORKER_POLL_SECONDS)


def _log_worker_exit(task: asyncio.Task) -> None:
    """A worker that dies takes the queue with it, so never let it die quietly."""
    if task.cancelled():
        return
    error = task.exception()
    if error:
        logger.error(f"Album worker stopped unexpectedly: {error}", exc_info=error)


def start_worker() -> None:
    global _worker_task
    if _worker_task and not _worker_task.done():
        return
    job_logs.install_task_log_handler()
    _worker_task = asyncio.create_task(worker_loop())
    _worker_task.add_done_callback(_log_worker_exit)


async def stop_worker() -> None:
    global _worker_task
    if not _worker_task:
        return
    _worker_task.cancel()
    try:
        await _worker_task
    except asyncio.CancelledError:
        pass
    _worker_task = None
