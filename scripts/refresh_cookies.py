#!/usr/bin/env python3
"""
NexClip — YouTube Cookie Refresher
====================================
Uses Python requests + MozillaCookieJar to visit YouTube with the existing
cookies, capture the fresh Set-Cookie headers (especially __Secure-1PSIDTS),
and write the refreshed cookies back to cookies.txt.

No browser / Playwright needed.

Usage:
    python3 refresh_cookies.py

Cron (every 25 min):
    */25 * * * * /home/ubuntu/NexClip/backend/venv/bin/python3 \
        /home/ubuntu/NexClip/scripts/refresh_cookies.py >> /tmp/cookie_refresh.log 2>&1
"""

import sys
import time
from http.cookiejar import MozillaCookieJar
from pathlib import Path

import requests

COOKIES_PATH = Path("/home/ubuntu/NexClip/cookies.txt")
LOG_PREFIX   = "[CookieRefresher]"

ESSENTIAL = {
    "__Secure-1PSID", "__Secure-3PSID",
    "__Secure-1PSIDTS", "__Secure-3PSIDTS",
    "__Secure-1PSIDCC", "__Secure-3PSIDCC",
    "SAPISID", "APISID", "HSID", "SSID", "SID",
    "LOGIN_INFO", "VISITOR_INFO1_LIVE", "PREF",
    "__Secure-YEC", "SOCS",
}

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept": (
        "text/html,application/xhtml+xml,application/xml;"
        "q=0.9,image/avif,image/webp,*/*;q=0.8"
    ),
    "Accept-Language": "en-US,en;q=0.9",
    "Accept-Encoding": "gzip, deflate, br",
    "Connection": "keep-alive",
    "Upgrade-Insecure-Requests": "1",
}


def log(msg: str):
    ts = time.strftime("%Y-%m-%d %H:%M:%S")
    print(f"{ts} {LOG_PREFIX} {msg}", flush=True)


def refresh_cookies():
    if not COOKIES_PATH.exists():
        log(f"ERROR: {COOKIES_PATH} not found — upload cookies.txt first.")
        return False

    # ── Load existing cookies into MozillaCookieJar ───────────────────────
    cj = MozillaCookieJar()
    try:
        cj.load(str(COOKIES_PATH), ignore_discard=True, ignore_expires=True)
        log(f"Loaded {len(list(cj))} cookies from {COOKIES_PATH}")
    except Exception as e:
        log(f"ERROR loading cookies: {e}")
        return False

    # ── Check essential cookies present before refresh ─────────────────────
    names_before = {c.name for c in cj}
    if "__Secure-1PSID" not in names_before:
        log("ERROR: __Secure-1PSID missing — re-export cookies.txt from Chrome.")
        return False
    log(f"Pre-refresh essential found: {names_before & ESSENTIAL}")

    # ── Visit YouTube — YouTube will issue fresh Set-Cookie headers ────────
    session = requests.Session()
    session.cookies = cj

    try:
        log("Visiting YouTube to trigger session token refresh...")
        resp = session.get(
            "https://www.youtube.com/",
            headers=HEADERS,
            timeout=20,
            allow_redirects=True,
        )
        log(f"Response: HTTP {resp.status_code}")
    except Exception as e:
        log(f"ERROR: HTTP request failed: {e}")
        return False

    if resp.status_code != 200:
        log(f"WARNING: Unexpected status {resp.status_code}")

    # ── Check what was refreshed ───────────────────────────────────────────
    names_after = {c.name for c in session.cookies}
    new_cookies  = names_after - names_before
    if new_cookies:
        log(f"New cookies received: {new_cookies}")

    psidts_present = "__Secure-1PSIDTS" in names_after
    psid_present   = "__Secure-1PSID" in names_after

    if not psid_present:
        log("✗ __Secure-1PSID lost after refresh — session is invalid.")
        return False

    # ── Also hit the accounts endpoint to refresh Google cookies ──────────
    try:
        session.get(
            "https://accounts.google.com/o/oauth2/auth",
            headers=HEADERS,
            timeout=10,
            allow_redirects=True,
        )
    except Exception:
        pass  # best-effort

    # ── Save refreshed cookies back to cookies.txt ─────────────────────────
    try:
        cj.save(str(COOKIES_PATH), ignore_discard=True, ignore_expires=True)
        log(f"✓ Saved {len(list(cj))} cookies → {COOKIES_PATH}")
    except Exception as e:
        log(f"ERROR saving cookies: {e}")
        return False

    # ── Final verification ─────────────────────────────────────────────────
    content = COOKIES_PATH.read_text()
    has_psid   = "__Secure-1PSID" in content
    has_psidts = "__Secure-1PSIDTS" in content

    log(f"__Secure-1PSID   present: {has_psid}")
    log(f"__Secure-1PSIDTS present: {has_psidts}")

    if has_psid:
        if not has_psidts:
            log("⚠ PSIDTS missing — YouTube did not issue new session token. Cookies still usable.")
        log("✓ Cookie refresh complete")
        return True

    log("✗ Cookie refresh failed — PSID missing from saved file")
    return False


if __name__ == "__main__":
    log("Starting cookie refresh...")
    success = refresh_cookies()
    if success:
        log("Done ✓")
        sys.exit(0)
    else:
        log("Failed ✗")
        sys.exit(1)
