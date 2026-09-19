import asyncio
import json
from bs4 import BeautifulSoup
from app.config.env_config import config
from selenium import webdriver
from selenium.webdriver.common.by import By
import time
import logging
import requests
import httpx
client = httpx.AsyncClient()

logger = logging.getLogger(__name__)


class ScrapingError(Exception):
    """
    A scraping failure, carrying what the browser was showing when it happened.

    An empty result and a login wall look identical from the outside, so the
    screenshot is often the only way to tell a rate-limited session from an
    album that really has no photo.
    """

    def __init__(self, message: str, screenshot: bytes = None, page_url: str = None, page_title: str = None):
        if page_url:
            message = f"{message} | page: {page_title or 'sans titre'} — {page_url}"
        super().__init__(message)
        self.screenshot = screenshot
        self.page_url = page_url
        self.page_title = page_title


def _capture_page_state(driver):
    """Best effort: a browser session already gone must not mask the real error."""
    try:
        return driver.get_screenshot_as_png(), driver.current_url, driver.title
    except Exception as e:
        logger.warning(f"Could not capture the browser state: {e}")
        return None, None, None


def _preload_all_images(driver):
    SCROLLABLE_DIV_CLASSES = "xdt5ytf x193iq5w x6ikm8r x1odjw0f"

    scrollable_div = driver.find_element(By.CSS_SELECTOR, "." + ".".join(SCROLLABLE_DIV_CLASSES.split()))

    SCROLL_PAUSE_TIME = 1.5

    last_height = driver.execute_script("return arguments[0].scrollHeight", scrollable_div)

    cpt = 0
    while True:
        # Scroll within the div
        driver.execute_script("arguments[0].scrollTo(0, arguments[0].scrollHeight);", scrollable_div)
        time.sleep(SCROLL_PAUSE_TIME)
        new_height = driver.execute_script("return arguments[0].scrollHeight", scrollable_div)

        if new_height == last_height and cpt == 3:
            break
        
        if new_height != last_height:
            cpt = 0

        if new_height == last_height:
            cpt += 1
            time.sleep(SCROLL_PAUSE_TIME)
            continue

        last_height = new_height

def get_imgs_from_albums(album_urls: list, cookies: list = None) -> list:
    """
    Extracts image URLs from a list of album URLs.
    
    Args:
        album_urls (list): A list of album URLs to scrape.
    Returns:
        list: A list of image URLs found in all albums.
    """
    if not album_urls:
        logger.warning("No album URLs provided for scraping.")
        return []
    
    if not config.SCRAPER_COOKIES and not cookies:
        raise ValueError("Scraper cookies are not configured. Please check your environment settings.")

    options = webdriver.ChromeOptions()
    if config.SCRAPER_HEADLESS:
        options.add_argument("--headless=new")

    options.add_argument("--no-sandbox")
    options.add_argument("--disable-dev-shm-usage")
    options.add_argument("--disable-gpu")
    options.add_argument("--disable-software-rasterizer")
    options.add_argument("--disable-extensions")
    options.add_argument("--disable-setuid-sandbox")

    options.add_experimental_option(
        "prefs", {"profile.default_content_setting_values.notifications": 2} # 2 to block notifications, 1 to allow
    )

    service = webdriver.ChromeService(
        log_output=open("/app/logs/chromedriver.log", "w"),
        service_args=["--verbose"],
    )

    try:
        driver = webdriver.Chrome(options=options, service=service)
    except Exception as e:
        logger.error(f"Failed to start Chrome: {e}")
        raise
    
    driver.set_window_size(2500, 1500)
    # Without this, a page that never finishes loading hangs the WebDriver
    # connection until its own 120s read timeout, leaving a session too broken
    # to even screenshot.
    driver.set_page_load_timeout(config.SCRAPER_PAGE_LOAD_TIMEOUT)

    try:
        driver.get("https://www.facebook.com/")
        if not cookies:
            cookies = config.SCRAPER_COOKIES
        for cookie in cookies:
            driver.add_cookie(cookie)
        driver.refresh()

        albums_img_urls = []
        for album_url in album_urls:
            logger.info(f"Scraping album: {album_url}")
            img_urls = _get_imgs_from_album(driver, album_url)
            if not img_urls:
                screenshot, page_url, page_title = _capture_page_state(driver)
                raise ScrapingError(
                    f"No image found on {album_url} — the album may be empty, or Facebook did not show it to this session",
                    screenshot, page_url, page_title,
                )
            albums_img_urls.append(img_urls)

        return albums_img_urls
    except ScrapingError:
        raise
    except Exception as e:
        screenshot, page_url, page_title = _capture_page_state(driver)
        raise ScrapingError(f"{type(e).__name__}: {e}", screenshot, page_url, page_title) from e
    finally:
        try:
            driver.quit()
        except Exception as e:
            logger.warning(f"Could not close the browser cleanly: {e}")

def _get_imgs_from_album(driver, album_url: str) -> list:
    """
    Extracts image URLs from a given album URL.
    
    Args:
        album_url (str): The URL of the album to scrape.
        
    Returns:
        list: A list of image URLs found in the album.
    """
    IMG_TAG_CLASS_NAME = "x5yr21d xl1xv1r x10l6tqk x13vifvy xh8yej3"
    driver.get(album_url)
    time.sleep(1.5)

    _preload_all_images(driver)
    htmlContent = driver.page_source
    soupHtmlTree = BeautifulSoup(htmlContent, features="html.parser")

    imgsDOM = soupHtmlTree.findAll('img', attrs={'class': IMG_TAG_CLASS_NAME})

    imgUrls = [img['src'] for img in imgsDOM if 'src' in img.attrs]

    logger.info(f"Found {len(imgUrls)} images in the album {album_url}.")
    return imgUrls

async def get_imgs_from_albums_async(album_urls: list, cookies: list = None):
    """
    Async extracts image URLs from a list of album URLs.
    Runs in a separate thread to avoid blocking the event loop.

    Args:
        album_urls (list): A list of album URLs to scrape.
    Returns:
        list: A list of image URLs found in all albums.
    """
    import concurrent.futures
    import contextvars
    loop = asyncio.get_event_loop()
    # Carry the context into the thread so log records emitted while scraping
    # still land in the buffer of the task being watched in the admin UI.
    context = contextvars.copy_context()
    with concurrent.futures.ThreadPoolExecutor(max_workers=1) as executor:
        return await loop.run_in_executor(executor, context.run, get_imgs_from_albums, album_urls, cookies)


async def get_content_from_img_url(img_url: str, max_retries: int = 3) -> bytes:
    """
    Fetches the content of an image from a given URL with retry logic.

    Args:
        img_url (str): The URL of the image to fetch.
        max_retries (int): Maximum number of retry attempts (default: 3).

    Returns:
        bytes: The content of the image.
    """
    # Configure timeout: 10s to connect, 60s to read (for large images)
    timeout = httpx.Timeout(connect=10.0, read=60.0, write=10.0, pool=10.0)

    last_exception = None
    for attempt in range(max_retries):
        try:
            response = await client.get(img_url, timeout=timeout)
            response.raise_for_status()
            return response.content
        except (httpx.ReadTimeout, httpx.ConnectTimeout) as e:
            last_exception = e
            if attempt < max_retries - 1:
                wait_time = 2 ** attempt  # Exponential backoff: 1s, 2s, 4s
                logger.warning(f"Timeout fetching image (attempt {attempt + 1}/{max_retries}), retrying in {wait_time}s: {img_url}")
                await asyncio.sleep(wait_time)
            else:
                logger.error(f"Error fetching image from {img_url} after {max_retries} attempts: {e}")
                raise e
        except Exception as e:
            logger.error(f"Error fetching image from {img_url}: {e}")
            raise e

    raise last_exception

