"""
Add a Facebook album with MinIO upload.

Usage:
    python add_album_minio.py "Album Name" "https://www.facebook.com/media/set/?set=oa.123&type=3"

Requires:
    BACKEND_TOKEN env var (or edit TOKEN below)
    API_URL env var (optional, defaults to http://localhost:8000/api)
"""

import sys
import os
import requests

TOKEN = os.getenv("BACKEND_TOKEN", "YOUR_TOKEN_HERE")
API_URL = os.getenv("API_URL", "http://localhost:8000/api")

if len(sys.argv) != 3:
    print("Usage: python add_album_minio.py <name> <facebook_url>")
    sys.exit(1)

name = sys.argv[1]
facebook_url = sys.argv[2]

print(f"Adding album '{name}' ...")
print(f"URL: {facebook_url}")

response = requests.post(
    f"{API_URL}/add-album-with-minio",
    headers={"Authorization": f"Bearer {TOKEN}"},
    json={"name": name, "facebook_url": facebook_url},
    timeout=600,  # 10 min, the pipeline can be long
)

print(f"Status: {response.status_code}")
print(response.json())
