"""
Facebook cookies used by the scraper.

Cookies are stored per account in the `fb_accounts` table so they survive a
restart and can be replaced from the admin UI. The cookie file pointed at by
SCRAPER_COOKIES_FILE stays as a fallback for an install with no account yet.
"""

import logging

import httpx

from app.config.env_config import config
from app.core.services.db import get_active_fb_account

logger = logging.getLogger(__name__)

VALID_SAME_SITE = ["Strict", "Lax", "None"]

DEFAULT_FB_ACCOUNT_NAME = "default"


def normalize_cookies(cookies: list) -> list:
    """Selenium rejects a cookie whose sameSite is missing or not one of its three values."""
    for cookie in cookies:
        if 'sameSite' not in cookie or cookie['sameSite'] not in VALID_SAME_SITE:
            cookie['sameSite'] = 'Lax'
    return cookies


async def get_scraper_cookies() -> list:
    """Cookies of the active Facebook account, falling back to the cookie file."""
    account = await get_active_fb_account()
    if account and account.get('cookies_json'):
        logger.info(f"Using Facebook cookies from account '{account['name']}'")
        return normalize_cookies(account['cookies_json'])

    logger.warning("No enabled Facebook account with cookies, falling back to the cookie file")
    return config.SCRAPER_COOKIES


async def check_cookies_session(cookies: list) -> dict:
    """
    Quick check that a cookie set is still a logged-in Facebook session.

    Requests a page that only exists for a logged-in user: Facebook answers a
    redirect to the login form when the session is dead. This is a cheap
    heuristic, not a guarantee the scraper will be allowed through.
    """
    jar = {cookie['name']: cookie['value'] for cookie in cookies if 'name' in cookie and 'value' in cookie}
    if not jar:
        return {'valid': False, 'detail': 'No usable cookie in the provided set.'}

    try:
        async with httpx.AsyncClient(follow_redirects=True, timeout=15) as client:
            response = await client.get(
                'https://www.facebook.com/me',
                cookies=jar,
                headers={'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'},
            )
    except Exception as e:
        logger.error(f"Cookie check request failed: {e}")
        return {'valid': False, 'detail': f'Could not reach Facebook: {e}'}

    final_url = str(response.url)
    if '/login' in final_url or 'checkpoint' in final_url:
        return {'valid': False, 'detail': f'Facebook redirected to {final_url} — the session is expired or flagged.'}

    return {'valid': True, 'detail': f'Session accepted by Facebook ({final_url}).'}
