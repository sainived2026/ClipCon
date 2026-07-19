#!/usr/bin/env python3
"""
NexClip — Local Browser Cookie Exporter (Windows)
==================================================
Uses yt-dlp to extract YouTube cookies from Firefox (recommended) or Chrome.

Why Firefox?
  - No app-bound encryption (Chrome 127+ blocks third-party access)
  - No file locking while browser is open
  - Same YouTube session works fine

Setup:
  1. Install Firefox: https://www.mozilla.org/firefox/
  2. Open Firefox, go to youtube.com, log in
  3. pip install yt-dlp
  4. Run this script

Schedule with Windows Task Scheduler to run every 30 minutes.
"""

import sys
import subprocess
import time
import shutil
from pathlib import Path

# ── CONFIGURATION ─────────────────────────────────────────────────────────────
SERVER_IP    = "3.151.227.216"
SERVER_USER  = "ubuntu"
REMOTE_PATH  = "/home/ubuntu/NexClip/cookies.txt"
SSH_KEY_PATH = r"C:\Users\Vedsa\.ssh\sussy-baka-ohio.pem"
LOCAL_TEMP   = Path(r"C:\Users\Vedsa\AppData\Local\Temp\yt_cookies.txt")

# Use firefox (no locking/encryption issues) or chrome (must be fully closed first)
BROWSER = "firefox"   # change to "chrome" if you prefer Chrome (close Chrome before running)

LOG_PREFIX = "[LocalCookieExporter]"

# Any short public video works — we just need yt-dlp to load cookies
TEST_URL = "https://www.youtube.com/watch?v=jNQXAC9IVRw"


def log(msg):
    print(f"{time.strftime('%H:%M:%S')} {LOG_PREFIX} {msg}", flush=True)


def install_ytdlp_if_missing():
    """Auto-install yt-dlp if not present in local Python."""
    try:
        import yt_dlp  # noqa: F401
        return True
    except ImportError:
        log("yt-dlp not found locally — installing...")
        r = subprocess.run([sys.executable, "-m", "pip", "install", "yt-dlp", "-q"],
                           capture_output=True)
        if r.returncode == 0:
            log("yt-dlp installed ✓")
            return True
        log(f"Failed to install yt-dlp: {r.stderr.decode()}")
        return False


def export_cookies_via_ytdlp() -> bool:
    """
    Run yt-dlp with --cookies-from-browser chrome + --cookies FILE.
    yt-dlp reads Chrome cookies (including v20/app-bound encrypted ones),
    merges them, and saves to the cookie file.
    """
    LOCAL_TEMP.parent.mkdir(parents=True, exist_ok=True)
    LOCAL_TEMP.unlink(missing_ok=True)  # start fresh

    cmd = [
        sys.executable, "-m", "yt_dlp",
        "--cookies-from-browser", BROWSER,
        "--cookies", str(LOCAL_TEMP),
        "--skip-download",
        "--quiet",
        "--no-warnings",
        TEST_URL,
    ]

    log("Extracting Chrome cookies via yt-dlp...")
    log(f"  command: {' '.join(cmd)}")

    result = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
    stderr = result.stderr or ""

    # yt-dlp writes the cookie file even if the download fails —
    # check the file exists rather than trusting the exit code
    if LOCAL_TEMP.exists() and LOCAL_TEMP.stat().st_size > 500:
        log(f"Cookie file created: {LOCAL_TEMP.stat().st_size} bytes")
        if result.returncode != 0:
            log("Note: yt-dlp download test failed (expected — cookies still extracted)")
    else:
        log(f"yt-dlp exited {result.returncode} and no usable cookie file was created")
        if "Could not copy" in stderr:
            log("→ Close ALL Chrome windows and retry, OR switch to Firefox.")
        if stderr.strip():
            log(f"Error: {stderr[:400]}")
        return False

    # Verify essential cookies are in the file
    content = LOCAL_TEMP.read_text(encoding="utf-8", errors="replace")
    found = {}
    for line in content.splitlines():
        if "\t" in line and not line.startswith("#"):
            parts = line.split("\t")
            if len(parts) >= 7:
                found[parts[5]] = parts[6][:15]

    essential_check = ["__Secure-1PSID", "SID", "LOGIN_INFO", "SAPISID"]
    for k in essential_check:
        status = f"✓ {found[k]}..." if k in found else "✗ MISSING"
        log(f"  {k}: {status}")

    if "__Secure-1PSID" not in found:
        log("ERROR: __Secure-1PSID missing — make sure you're logged into YouTube in Chrome.")
        return False

    if "LOGIN_INFO" not in found:
        log("WARNING: LOGIN_INFO missing — visit youtube.com in Chrome then retry.")

    log(f"Cookie file ready: {LOCAL_TEMP} ({LOCAL_TEMP.stat().st_size} bytes)")
    return True


def upload_to_server() -> bool:
    """SCP the cookie file to the AWS server."""
    key = Path(SSH_KEY_PATH)
    if not key.exists():
        log(f"ERROR: SSH key not found: {SSH_KEY_PATH}")
        return False

    scp = shutil.which("scp")
    if not scp:
        log("ERROR: scp not in PATH. Install Git for Windows (includes scp).")
        return False

    cmd = [
        scp,
        "-i", str(key),
        "-o", "StrictHostKeyChecking=no",
        "-o", "ConnectTimeout=15",
        str(LOCAL_TEMP),
        f"{SERVER_USER}@{SERVER_IP}:{REMOTE_PATH}",
    ]

    log(f"Uploading → {SERVER_USER}@{SERVER_IP}:{REMOTE_PATH} ...")
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        if r.returncode == 0:
            log("✓ Upload complete — server cookies refreshed")
            return True
        log(f"✗ SCP failed (code {r.returncode}): {r.stderr.strip()}")
        return False
    except subprocess.TimeoutExpired:
        log("✗ SCP timed out")
        return False


def main():
    log("Starting cookie export...")

    if not install_ytdlp_if_missing():
        sys.exit(1)

    if not export_cookies_via_ytdlp():
        sys.exit(1)

    if not upload_to_server():
        log(f"Cookies saved locally at: {LOCAL_TEMP}")
        log("Fix the SSH key path and re-run to upload.")
        sys.exit(1)

    log("All done ✓  Server cookies are fresh.")


if __name__ == "__main__":
    main()
