import os

from pydantic_settings import BaseSettings
from dotenv import load_dotenv
import simplejson as json
import logging
from datetime import time

logger = logging.getLogger(__name__)

load_dotenv()

def load_scrapper_cookies(filepath: str) -> str:
    try:
        with open(filepath, 'r') as file:
            cookies = json.load(file)
            for cookie in cookies:
                if 'sameSite' not in cookie or cookie['sameSite'] not in ["Strict", "Lax", "None"]:
                    cookie['sameSite'] = 'Lax'
            return cookies
    except FileNotFoundError:
        logger.warning(f"Cookie file {filepath} not found. Returning empty cookies for scraper.")
        return []

class Config(BaseSettings):
    ENV: str = "dev"
    DEBUG: bool = True
    APP_HOST: str = "0.0.0.0"
    APP_PORT: int = int(os.getenv("BACKEND_PORT", 8000))
    SUPABASE_URL: str = os.getenv("SUPABASE_URL")
    SUPABASE_KEY: str = os.getenv("SUPABASE_KEY")
    SUPABASE_EXPIRATION_TIME: int = int(os.getenv("SUPABASE_EXPIRATION_TIME", 48))  # in hours
    DEEPFACE_MODEL: str = os.getenv("DEEPFACE_MODEL")
    DEEPFACE_DETECTOR_BACKEND: str = os.getenv("DEEPFACE_DETECTOR_BACKEND")
    BACKEND_TOKEN: str = os.getenv("BACKEND_TOKEN")
    SCRAPER_COOKIES_FILE: str = os.getenv("SCRAPER_COOKIES_FILE", "cookies.json")
    SCRAPER_COOKIES: list = load_scrapper_cookies(SCRAPER_COOKIES_FILE)
    SCRAPER_HEADLESS: bool = os.getenv("SCRAPER_HEADLESS", True).lower() in ["true", "True"]
    # Kept under the WebDriver client's own 120s read timeout, so a slow page
    # fails as a clean Selenium timeout instead of killing the connection.
    SCRAPER_PAGE_LOAD_TIMEOUT: int = int(os.getenv("SCRAPER_PAGE_LOAD_TIMEOUT", "90"))

    # freshness window: albums should be scraped at least once per this interval
    RF_FRESHNESS_DAYS: float = float(os.getenv("FRESHNESS_DAYS", "2.5"))  # 2–3 days

    # schedule window each day (24h works too). Using UTC internally.
    RF_WINDOW_START: time = time.fromisoformat(os.getenv("SCRAPE_WINDOW_START", "00:00:00"))
    RF_WINDOW_END: time = time.fromisoformat(os.getenv("SCRAPE_WINDOW_END", "23:59:00"))

    # how often scheduler reslices the day and fills the queue
    RF_SCHEDULER_EVERY: int = int(os.getenv("SCHEDULER_EVERY_MINUTES", "10"))

    # jitter to avoid obvious patterns
    RF_JITTER_SECONDS: int = int(os.getenv("SLOT_JITTER_SECONDS", "90"))

    # worker poll & concurrency
    RF_WORKER_POLL_SECONDS: int = int(os.getenv("WORKER_POLL_SECONDS", "15"))
    RF_MAX_GLOBAL_CONCURRENCY: int = int(os.getenv("MAX_GLOBAL_CONCURRENCY", "4"))

    # lease duration to claim jobs safely (single instance is fine; leases add extra safety)
    RF_LEASE_MINUTES: int = int(os.getenv("JOB_LEASE_MINUTES", "20"))

    # exponential backoff for failures (per attempt)
    RF_RETRY_BACKOFF_MIN: int = int(os.getenv("RETRY_BACKOFF_MIN_SECONDS", "900"))   # 15 min
    RF_RETRY_BACKOFF_MAX: int = int(os.getenv("RETRY_BACKOFF_MAX_SECONDS", "7200"))  # 2 h
    RF_MAX_ATTEMPTS: int = int(os.getenv("MAX_ATTEMPTS", "5"))

    # cool-down if we detect rate-limits / checkpoint
    RF_ACCOUNT_COOLDOWN_MINUTES: int = int(os.getenv("ACCOUNT_COOLDOWN_MINUTES", "120"))

    # MinIO configuration
    MINIO_URL: str = os.getenv("MINIO_URL", "")
    MINIO_ACCESS_KEY: str = os.getenv("MINIO_ACCESS_KEY", "")
    MINIO_SECRET_KEY: str = os.getenv("MINIO_SECRET_KEY", "")
    MINIO_BUCKET: str = os.getenv("MINIO_BUCKET", "")
    MINIO_OBJECT_TTL: int = int(os.getenv("MINIO_OBJECT_TTL", "3600"))  # in seconds

class DevelopmentConfig(Config):
    ENV: str = "dev"
    DEBUG: bool = True

class ProductionConfig(Config):
    ENV: str = "prod"
    DEBUG: bool = False

def get_config():
    env = os.getenv("ENV", "dev")

    if env == "development" or env == "dev":
        return DevelopmentConfig()
    elif env == "production" or env == "prod":
        return ProductionConfig()

    # Any other value (a staging deploy, a typo) used to return None, which the
    # app only noticed on the first request that read the config.
    logger.warning(f"Unknown ENV '{env}', falling back to production settings.")
    return ProductionConfig()

config: Config = get_config()
  