import io
import uuid
import asyncio
import boto3
from botocore.config import Config as BotoConfig
from botocore.exceptions import BotoCoreError, ClientError
from fastapi.concurrency import run_in_threadpool
from app.config.env_config import config
import logging

logger = logging.getLogger(__name__)

_s3_client = None

def get_s3_client():
    """
    Get or create a singleton S3 client for MinIO.
    """
    global _s3_client
    if _s3_client is None:
        _s3_client = boto3.client(
            's3',
            endpoint_url=config.MINIO_URL,
            aws_access_key_id=config.MINIO_ACCESS_KEY,
            aws_secret_access_key=config.MINIO_SECRET_KEY,
            region_name='us-east-1',
            config=BotoConfig(signature_version='s3v4', s3={'addressing_style': 'path'})
        )
    return _s3_client


def generate_presigned_url_from_minio_key(minio_key: str, bucket: str = None, ttl_seconds: int = None) -> str:
    """
    Generate a presigned URL from a MinIO object key.

    Args:
        minio_key (str): The MinIO object key (e.g., '195/0040_82ccd2a77297440a9ff13850c957d713.jpg')
        bucket (str, optional): The bucket name. Defaults to MINIO_BUCKET from config.
        ttl_seconds (int, optional): Time to live in seconds. Defaults to MINIO_OBJECT_TTL from config.

    Returns:
        str: The presigned URL for the object.
    """
    if not minio_key:
        raise ValueError("minio_key is required")

    bucket_name = bucket or config.MINIO_BUCKET
    ttl = ttl_seconds or config.MINIO_OBJECT_TTL

    if not bucket_name:
        raise ValueError("MinIO bucket is not configured")

    try:
        client = get_s3_client()
        presigned_url = client.generate_presigned_url(
            'get_object',
            Params={
                'Bucket': bucket_name,
                'Key': minio_key
            },
            ExpiresIn=ttl
        )
        return presigned_url
    except Exception as e:
        logger.error(f"Error generating presigned URL for key {minio_key}: {e}")
        raise e


async def upload_image_to_minio(
    image_content: bytes,
    album_id: int,
    idx: int,
    bucket: str = None,
    max_retries: int = 3,
) -> str:
    """
    Upload image bytes to MinIO with exponential backoff retry.

    Args:
        image_content: Raw image bytes.
        album_id: Album ID (used as folder prefix).
        idx: Image index within the album (for ordered key naming).
        bucket: Bucket name (defaults to MINIO_BUCKET from config).
        max_retries: Max retry attempts on transient errors.

    Returns:
        The minio_key string for the uploaded object.
    """
    bucket_name = bucket or config.MINIO_BUCKET
    if not bucket_name:
        raise ValueError("MinIO bucket is not configured")

    minio_key = f"{album_id}/{idx:04d}_{uuid.uuid4().hex}.jpg"
    client = get_s3_client()

    last_exception = None
    for attempt in range(max_retries):
        try:
            await run_in_threadpool(
                client.put_object,
                Bucket=bucket_name,
                Key=minio_key,
                Body=image_content,
                ContentType="image/jpeg",
            )
            return minio_key
        except (BotoCoreError, ClientError) as e:
            last_exception = e
            if attempt < max_retries - 1:
                wait_time = 2 ** attempt  # 1s, 2s, 4s
                logger.warning(
                    f"MinIO upload failed (attempt {attempt + 1}/{max_retries}), "
                    f"retrying in {wait_time}s for key {minio_key}: {e}"
                )
                await asyncio.sleep(wait_time)
            else:
                logger.error(f"MinIO upload failed after {max_retries} attempts for key {minio_key}: {e}")
                raise e
        except Exception as e:
            logger.error(f"Unexpected error uploading to MinIO key {minio_key}: {e}")
            raise e

    raise last_exception


def failure_screenshot_key(album_id: int) -> str:
    """
    Where the browser capture of an album's last failure lives.

    The key is derived from the album id rather than stored, so the admin can
    look for a capture without a column to hold it, and a new attempt simply
    overwrites the previous one.
    """
    return f"debug/album-{album_id}/last-failure.png"


async def upload_failure_screenshot(screenshot: bytes, album_id: int, bucket: str = None):
    """
    Store the browser capture taken when scraping failed.

    Returns the key, or None if it could not be stored: a debugging aid must
    never replace the error it was meant to explain.
    """
    bucket_name = bucket or config.MINIO_BUCKET
    if not bucket_name:
        logger.warning("MinIO bucket is not configured, dropping the failure screenshot")
        return None

    minio_key = failure_screenshot_key(album_id)
    try:
        await run_in_threadpool(
            get_s3_client().put_object,
            Bucket=bucket_name,
            Key=minio_key,
            Body=screenshot,
            ContentType="image/png",
        )
        logger.info(f"Saved the browser capture of the failure to {minio_key}")
        return minio_key
    except Exception as e:
        logger.error(f"Could not save the failure screenshot for album {album_id}: {e}")
        return None
