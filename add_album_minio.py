"""
Add a Facebook album with MinIO upload.

Usage:
    python add_album_minio.py "Album Name" "https://www.facebook.com/media/set/?set=oa.123&type=3"

Requires (in the environment or in a .env file next to this script, see .env.example):
    BACKEND_TOKEN
    API_URL (optional, defaults to http://localhost:8000/api)
"""

import sys
import os
import requests

try:
    from dotenv import load_dotenv

    load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))
except ImportError:
    pass

BACKEND_TOKEN = os.getenv("BACKEND_TOKEN")
if not BACKEND_TOKEN:
    sys.exit("BACKEND_TOKEN env var is required")
API_URL = os.getenv("API_URL", "http://localhost:8000/api")
print(f"Using API URL: {API_URL}")
print(f"Using Backend Token: {'***' + BACKEND_TOKEN[-4:] if BACKEND_TOKEN else 'None'}'")

data = {
    "name": "PROJET X WILD",
    "facebook_url": "https://www.facebook.com/media/set?set=oa.35038424272423801&type=3"
}

name = data["name"]
facebook_url = data["facebook_url"]

print(f"Adding album '{name}' ...")
print(f"URL: {facebook_url}")

response = requests.post(
    f"{API_URL}/add-album-with-minio",
    headers={"Authorization": f"Bearer {BACKEND_TOKEN}"},
    json={"name": name, "facebook_url": facebook_url},
    timeout=600,  # 10 min, the pipeline can be long
)

print(f"Status: {response.status_code}")
print(response.json())
