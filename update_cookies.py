"""
Update scraper cookies on the running server.

Usage:
    python update_cookies.py path/to/cookies.json

Requires:
    BACKEND_TOKEN env var (or edit TOKEN below)
    API_URL env var (optional, defaults to http://localhost:8000/api)
"""

import sys
import os
import json
import requests

TOKEN = os.getenv("BACKEND_TOKEN", "YOUR_TOKEN_HERE")
API_URL = os.getenv("API_URL", "http://localhost:8000/api")

if len(sys.argv) != 2:
    print("Usage: python update_cookies.py <cookies.json>")
    sys.exit(1)

cookies_file = sys.argv[1]

with open(cookies_file, "r") as f:
    cookies = json.load(f)

print(f"Sending {len(cookies)} cookies from {cookies_file} ...")

response = requests.post(
    f"{API_URL}/update-scraper-cookies",
    headers={"Authorization": f"Bearer {TOKEN}"},
    json={"cookies": cookies},
    timeout=30,
)

print(f"Status: {response.status_code}")
print(response.json())
