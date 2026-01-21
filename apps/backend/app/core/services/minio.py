import boto3
from botocore.config import Config as BotoConfig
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
