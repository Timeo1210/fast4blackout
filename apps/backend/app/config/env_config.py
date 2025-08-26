import os

from pydantic_settings import BaseSettings
from dotenv import load_dotenv
import simplejson as json
import logging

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
    
config: Config = get_config()
  