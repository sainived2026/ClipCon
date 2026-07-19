"""
ClipCon — Video Download Service
=================================
Production-grade downloader using yt-dlp with:
  - bgutil HTTP sidecar   → Proof-of-Origin (PO) tokens   [port 4416]
  - cookies.txt           → YouTube account authentication
  - Subprocess-based      → avoids Python yt-dlp API SABR limitations
  - Google Drive support  → direct download via yt-dlp GoogleDrive extractor

April 2026 working configuration:
  - Default client hierarchy (no forced player_client → gets 1080p+)
  - pot_provider=bgutil_http  (explicit bgutil PO token invocation)
  - deno for nsig solving  (auto-detected via PATH, not Node.js)
"""

import os
import uuid
import subprocess
import shutil
import time
import socket
import re
import urllib.request
from pathlib import Path
from typing import Dict, Any, Optional
from loguru import logger

from app.core.config import get_settings
from app.core.binaries import get_yt_dlp_path

settings = get_settings()

# ── Constants ──────────────────────────────────────────────────────────────────
BGUTIL_PORT       = 4416
BGUTIL_SERVER_DIR = Path("/home/ubuntu/bgutil-server/server")
BGUTIL_DIST_MAIN  = BGUTIL_SERVER_DIR / "dist" / "main.js"
COOKIES_PATH      = Path("/home/ubuntu/NexClip/cookies.txt")
NODE_BIN          = shutil.which("node") or "/usr/bin/node"
HOME_DIR          = "/home/ubuntu"


# ── bgutil health helpers ──────────────────────────────────────────────────────

def _bgutil_is_alive() -> bool:
    """Check if bgutil PO token server is listening on localhost:4416."""
    try:
        urllib.request.urlopen(f"http://127.0.0.1:{BGUTIL_PORT}/ping", timeout=3)
        return True
    except Exception:
        try:
            with socket.create_connection(("127.0.0.1", BGUTIL_PORT), timeout=3):
                return True
        except OSError:
            return False


def _start_bgutil_server() -> bool:
    """Launch bgutil Node.js server as detached process. Returns True if ready within 10s."""
    if not BGUTIL_DIST_MAIN.exists():
        logger.warning(f"bgutil dist not found at {BGUTIL_DIST_MAIN}.")
        return False
    if not NODE_BIN:
        logger.warning("Node.js not found — cannot start bgutil server.")
        return False
    try:
        env = _build_subprocess_env()
        subprocess.Popen(
            [NODE_BIN, str(BGUTIL_DIST_MAIN)],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            cwd=str(BGUTIL_SERVER_DIR),
            env=env,
            start_new_session=True,
        )
        logger.info("bgutil server launched, waiting for readiness…")
        for _ in range(20):
            time.sleep(0.5)
            if _bgutil_is_alive():
                logger.info(f"bgutil PO token server ready on :{BGUTIL_PORT}")
                return True
        logger.warning("bgutil server did not become ready within 10s.")
        return False
    except Exception as exc:
        logger.warning(f"Failed to start bgutil server: {exc}")
        return False


def ensure_bgutil_running() -> bool:
    """Ensure bgutil is running; start it if not."""
    if _bgutil_is_alive():
        return True
    logger.info("bgutil not detected — attempting to start…")
    return _start_bgutil_server()


# ── Subprocess environment ─────────────────────────────────────────────────────

def _build_subprocess_env() -> dict:
    """
    Build a clean, complete environment for yt-dlp subprocess calls.
    Celery (prefork or threads) can inherit a stripped environment.
    This guarantees HOME, PATH (including deno), and temp dirs are always set.

    Critical:
      - /home/ubuntu/.deno/bin MUST be on PATH → yt-dlp uses deno to solve nsig
        challenges, which unlocks DASH streams (720p/1080p). Without deno only the
        combined 360p stream (format 18) is accessible.
      - NODE_CHANNEL_FD must be removed → PM2 sets this IPC fd which causes
        deno to crash with 'error: Failed to load module' on ARM64.
    """
    env = os.environ.copy()
    env["HOME"] = HOME_DIR

    # Ensure deno, venv, and system bins are on PATH (order matters: deno first)
    priority_paths = [
        f"{HOME_DIR}/.deno/bin",          # deno — required for nsig/n-challenge
        "/home/ubuntu/NexClip/venv/bin",  # yt-dlp, ffmpeg wrappers
        "/usr/local/bin",
        "/usr/bin",
        "/bin",
        "/usr/local/sbin",
        "/usr/sbin",
    ]
    existing_path = env.get("PATH", "")
    for sp in reversed(priority_paths):
        if sp not in existing_path:
            env["PATH"] = sp + ":" + env.get("PATH", "")

    # Remove PM2's IPC file descriptor — crashes deno on ARM64
    env.pop("NODE_CHANNEL_FD", None)

    # yt-dlp / XDG cache
    env["XDG_CACHE_HOME"] = os.path.join(HOME_DIR, ".cache")
    os.makedirs(os.path.join(HOME_DIR, ".cache", "yt-dlp"), exist_ok=True)

    # Temp dirs
    env.setdefault("TMPDIR", "/tmp")
    env.setdefault("TEMP",   "/tmp")
    env.setdefault("TMP",    "/tmp")

    return env


# ── Download Service ───────────────────────────────────────────────────────────

class DownloadService:
    """Downloads videos from YouTube and public URLs using yt-dlp (subprocess)."""

    def __init__(self):
        self.yt_dlp_bin       = get_yt_dlp_path()
        self._subprocess_env  = _build_subprocess_env()
        self._bgutil_alive    = _bgutil_is_alive()
        logger.info(
            f"DownloadService | yt-dlp: {self.yt_dlp_bin} | "
            f"node: {NODE_BIN} | bgutil: {'✓' if self._bgutil_alive else '✗'}"
        )

    # ── URL Classification ──────────────────────────────────────────────────────

    @staticmethod
    def _is_youtube_url(url: str) -> bool:
        """Check if URL is a YouTube video."""
        return bool(re.search(
            r'(youtube\.com/watch|youtu\.be/|youtube\.com/shorts/|youtube\.com/embed/)',
            url, re.IGNORECASE
        ))

    @staticmethod
    def _is_gdrive_url(url: str) -> bool:
        """Check if URL is a Google Drive share link."""
        return bool(re.search(
            r'(drive\.google\.com/file/d/|drive\.google\.com/open\?id=|docs\.google\.com/.*export)',
            url, re.IGNORECASE
        ))

    # ── Public API ─────────────────────────────────────────────────────────────

    def download_video(self, url: str, project_folder: str) -> Dict[str, Any]:
        """Download video from URL. Returns {file_path, filename, file_size}."""
        output_dir = f"{project_folder}/upload"
        try:
            from app.services.storage_service import get_storage
            storage = get_storage()
            abs_dir = storage.get_absolute_path(output_dir)
        except Exception:
            abs_dir = output_dir

        Path(abs_dir).mkdir(parents=True, exist_ok=True)

        filename   = f"{uuid.uuid4().hex}.mp4"
        abs_output = str(Path(abs_dir) / filename)

        # Only start bgutil for YouTube URLs
        if self._is_youtube_url(url):
            if not ensure_bgutil_running():
                logger.warning("bgutil unavailable — PO token generation will be skipped.")

        # Log source type
        if self._is_gdrive_url(url):
            logger.info(f"Source detected: Google Drive — {url}")
        elif self._is_youtube_url(url):
            logger.info(f"Source detected: YouTube — {url}")
        else:
            logger.info(f"Source detected: Generic URL — {url}")

        success, error_msg = self._try_download(url, abs_output)

        if not success:
            clean_err = f"Download failed: {error_msg}"
            if "confirm you're not a bot" in error_msg or "Sign in" in error_msg:
                clean_err = (
                    "YouTube bot-detection triggered. Fresh cookies required. "
                    "Run: python scripts/local_cookie_exporter.py"
                )
            elif self._is_gdrive_url(url):
                clean_err = (
                    f"Google Drive download failed. Ensure the file is shared as "
                    f"'Anyone with the link can view'. Error: {error_msg[:200]}"
                )
            raise RuntimeError(clean_err)

        # Resolve file (yt-dlp may change extension)
        if not Path(abs_output).exists():
            for f in Path(abs_dir).glob(f"{filename.rsplit('.', 1)[0]}*"):
                abs_output = str(f)
                filename   = f.name
                break
            else:
                raise RuntimeError("Downloaded file not found after yt-dlp exit.")

        file_size = Path(abs_output).stat().st_size
        file_path = f"{output_dir}/{filename}"
        logger.info(f"Download complete: {file_path} ({file_size:,} bytes)")
        return {"file_path": file_path, "filename": filename, "file_size": file_size}

    def validate_url(self, url: str) -> bool:
        return bool(url) and len(url) >= 10 and url.startswith(("http://", "https://"))

    # ── Private helpers ────────────────────────────────────────────────────────

    def _build_cmd(self, output_path: str, cookies: bool, bgutil: bool) -> list:
        """
        Build yt-dlp command for YouTube URLs.

        April 2026 ARM64 working configuration:
          - NO player_client forced → yt-dlp default hierarchy gives 1080p DASH streams
          - NO --js-runtimes node  → deno is auto-detected via PATH (Node.js crashes ARM64)
          - pot_provider=bgutil_http → bgutil PO token injection when available (port 4416)
          - deno solves nsig (n-challenge) which unlocks DASH streams above 360p
        """
        # Only inject bgutil PO token provider — no forced player_client
        extractor_parts = []
        if bgutil and self._bgutil_alive:
            extractor_parts.append("pot_provider=bgutil_http")

        cmd = [self.yt_dlp_bin]

        # Only add --extractor-args if we have something to inject
        if extractor_parts:
            cmd += ["--extractor-args", f"youtube:{';'.join(extractor_parts)}"]

        cmd += [
            # ── Format: best quality up to 1080p, no ext restriction ───────
            "--format", (
                "bestvideo[height<=1080]+bestaudio[ext=m4a]"
                "/bestvideo[height<=1080]+bestaudio"
                "/bestvideo+bestaudio"
                "/best"
            ),
            "--merge-output-format", "mp4",
            # ── Output / reliability ────────────────────────────────────────
            "--output",            output_path,
            "--no-playlist",
            "--no-progress",
            "--socket-timeout",    "30",
            "--retries",           "5",
            "--extractor-retries", "3",
            "--fragment-retries",  "10",
        ]

        if cookies and COOKIES_PATH.exists():
            cmd += ["--cookies", str(COOKIES_PATH)]

        return cmd

    def _run(self, cmd: list, url: str, label: str) -> tuple[bool, str]:
        """Execute yt-dlp command and return (success, error_message)."""
        full_cmd = cmd + [url]
        logger.info(f"yt-dlp attempt [{label}]: {url}")
        logger.debug(f"Command: {' '.join(full_cmd)}")
        try:
            result = subprocess.run(
                full_cmd,
                capture_output=True,
                text=True,
                timeout=getattr(settings, "DOWNLOAD_TIMEOUT", 600),
                start_new_session=True,
                env=self._subprocess_env,
                cwd=HOME_DIR,
            )
            if result.returncode == 0:
                logger.info(f"✓ Download succeeded [{label}]")
                return True, ""
            err = (result.stderr or result.stdout or f"exit {result.returncode}").strip()
            logger.warning(f"✗ [{label}] failed (rc={result.returncode}): {err[:400]}")
            return False, err
        except subprocess.TimeoutExpired:
            msg = f"Timed out after {getattr(settings, 'DOWNLOAD_TIMEOUT', 600)}s"
            logger.error(msg)
            return False, msg
        except Exception as exc:
            logger.error(f"Unexpected error [{label}]: {exc}")
            return False, str(exc)

    def _build_generic_cmd(self, output_path: str) -> list:
        """
        Build a simplified yt-dlp command for non-YouTube sources
        (Google Drive, Vimeo, direct URLs, etc.).
        No YouTube-specific flags (bgutil, cookies, extractor-args).
        """
        return [
            self.yt_dlp_bin,
            "--format", (
                "bestvideo[height<=1080]+bestaudio"
                "/bestvideo+bestaudio"
                "/best"
            ),
            "--merge-output-format", "mp4",
            "--output",            output_path,
            "--no-playlist",
            "--no-progress",
            "--socket-timeout",    "60",
            "--retries",           "5",
            "--fragment-retries",  "10",
        ]

    def _try_download(self, url: str, abs_output: str) -> tuple[bool, str]:
        """
        Try download strategies based on URL type:
          - Google Drive / generic URLs: direct download (no YouTube auth)
          - YouTube URLs: full auth stack with fallback chain
        """
        last_error = "Unknown error"

        # ── Non-YouTube sources (Google Drive, Vimeo, direct links) ────────
        if not self._is_youtube_url(url):
            label = "gdrive" if self._is_gdrive_url(url) else "generic"
            cmd = self._build_generic_cmd(abs_output)
            ok, err = self._run(cmd, url, label)
            if ok:
                return True, ""
            last_error = err
            return False, last_error

        # ── YouTube: Strategy 1 — cookies + bgutil PO token ───────────────
        if COOKIES_PATH.exists():
            cmd = self._build_cmd(abs_output, cookies=True, bgutil=True)
            ok, err = self._run(cmd, url, "cookies+bgutil")
            if ok:
                return True, ""
            last_error = err
            if "Video unavailable" in err and "bot" not in err:
                return False, last_error

        # ── YouTube: Strategy 2 — cookies only ────────────────────────────
        if COOKIES_PATH.exists():
            cmd = self._build_cmd(abs_output, cookies=True, bgutil=False)
            ok, err = self._run(cmd, url, "cookies-only")
            if ok:
                return True, ""
            last_error = err
            if "Video unavailable" in err and "bot" not in err:
                return False, last_error

        # ── YouTube: Strategy 3 — no auth (last resort) ──────────────────
        cmd = self._build_cmd(abs_output, cookies=False, bgutil=False)
        ok, err = self._run(cmd, url, "no-auth")
        if ok:
            return True, ""
        last_error = err

        return False, last_error
