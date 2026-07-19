"""
Nexearch — Metricool API Scraper
Pulls published posts and analytics directly from the Metricool REST API.
No browser automation needed — uses the authenticated API token.

Supports: instagram, tiktok, youtube, facebook, linkedin, twitter, threads
"""

import json
import asyncio
from datetime import datetime, timezone, timedelta
from typing import Optional, Dict, Any, List

from loguru import logger

from nexearch.tools.scrapers.base import BaseScraper, ScrapingResult
from nexearch.schemas.raw_post import RawPostCreate, PostMetrics


# ── Platform → Metricool endpoint/network mapping ─────────────────────────────

# ── Confirmed working endpoints (verified against live Metricool API) ─────────
# youtube: /stats/youtube/posts returns 404 — the correct endpoint is /stats/youtube/videos
# tiktok:  No direct post-list endpoint exists — route to timeline fallback
_PLATFORM_POST_ENDPOINTS: Dict[str, List[str]] = {
    # Platforms with direct post-list endpoints
    # instagram: v1 reels/posts endpoints may return [] for some account configs;
    #            the scraper will auto-fallback to /v2/analytics/timelines when empty.
    "instagram":  ["/stats/instagram/reels", "/stats/instagram/posts"],
    "facebook":   ["/stats/facebook/posts"],
    "linkedin":   ["/stats/linkedin/posts"],
    "tiktok":     [],   # No direct post list — use timeline fallback
    "youtube":    ["/stats/youtube/videos"],
    "twitter":    [],   # No direct post list — use timeline fallback
    "threads":    [],   # No direct post list — use timeline fallback
}

# Platforms that should fall back to /v2/analytics/timelines when the direct
# post endpoint returns 0 items (instead of failing silently).
# subject param tells the API which content type to query (reels, posts, video, etc.)
_TIMELINE_FALLBACK_ON_EMPTY: Dict[str, str] = {
    "instagram": "reels",   # subject=reels returns real interaction data
    "tiktok":    "video",
    "twitter":   "tweet",
    "threads":   "thread",
}

# Metricool network name used in the timeline API (must be UPPERCASE)
_PLATFORM_NETWORK_NAME: Dict[str, str] = {
    "instagram": "INSTAGRAM",
    "tiktok":    "TIKTOK",
    "youtube":   "YOUTUBE",
    "facebook":  "FACEBOOK",
    "linkedin":  "LINKEDIN",
    "twitter":   "TWITTER",
    "threads":   "THREADS",
}

# sortcolumn param for /stats/... post-list endpoints
_POST_SORT_COL: Dict[str, str] = {
    "/stats/instagram/reels":  "engagement",
    "/stats/instagram/posts":  "engagement",
    "/stats/facebook/posts":   "engagement",
    "/stats/linkedin/posts":   "engagement",
    "/stats/youtube/videos":   "engagement",
}


class MetricoolScraper(BaseScraper):
    """
    Scraper that pulls content + analytics directly from the Metricool API.

    Requires:
        metricool_api_key  — the X-Mc-Auth token
        user_id            — Metricool userId (from profile listing)
        blog_id            — Metricool brandId (blogId)

    If user_id/blog_id aren't stored in credentials yet, the scraper will
    call /admin/simpleProfiles via MetricoolClient.find_profile() to resolve
    the correct brand from account_url — with proper handle normalization.
    """

    def __init__(
        self,
        platform: str,
        client_id: str,
        api_token: str = "",
        user_id: str = "",
        blog_id: str = "",
        lookback_days: int = 90,
    ):
        super().__init__(platform, client_id)
        self._api_token = api_token
        self._user_id = user_id
        self._blog_id = blog_id
        self._lookback_days = lookback_days

    # ── Interface ──────────────────────────────────────────────────────────────

    @property
    def scrape_method_name(self) -> str:
        return "metricool_api"

    async def check_availability(self) -> bool:
        return bool(self._api_token)

    async def refresh_metrics(
        self,
        account_url: str,
        post_ids: List[str],
        credentials: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Dict[str, Any]]:
        """Not supported for Metricool — returns empty dict."""
        return {}

    async def scrape(
        self,
        account_url: str,
        max_posts: int = 100,
        resume_cursor: Optional[str] = None,
        credentials: Optional[Dict[str, Any]] = None,
        since_date: Optional[datetime] = None,
    ) -> ScrapingResult:
        result = ScrapingResult()
        result.scrape_method = self.scrape_method_name

        if not self._api_token:
            result.add_error("MetricoolScraper: No API token configured")
            return result

        # Resolve user_id / blog_id if not provided
        if not self._blog_id or not self._user_id:
            creds = credentials or {}
            self._blog_id = self._blog_id or str(creds.get("metricool_blog_id", "") or "")
            self._user_id = self._user_id or str(creds.get("metricool_user_id", "") or "")

            if not self._blog_id or not self._user_id:
                resolved = await self._resolve_brand(account_url, credentials or {})
                if not resolved:
                    result.add_error(
                        f"MetricoolScraper: Could not find a Metricool profile matching "
                        f"account_url='{account_url}' for client '{self.client_id}'. "
                        "Ensure the account is connected to your Metricool brand."
                    )
                    return result
                self._blog_id, self._user_id = resolved

        # Date range
        end_dt = datetime.now(timezone.utc)
        start_dt = since_date or (end_dt - timedelta(days=self._lookback_days))
        start_str = start_dt.strftime("%Y%m%d")
        end_str = end_dt.strftime("%Y%m%d")

        logger.info(
            f"[MetricoolScraper] Fetching {self.platform} content for client '{self.client_id}' "
            f"({start_str} → {end_str}), blog_id={self._blog_id}, user_id={self._user_id}"
        )

        # ── Pull account-level platform metrics for deeper LLM analysis ───────
        # This fetches aggregate account health: followers, avg engagement,
        # total impressions, etc. — not available from individual post endpoints.
        try:
            from nexearch.tools.metricool import get_metricool_client
            mc = get_metricool_client(access_token=self._api_token)
            platform_metrics = await mc.fetch_platform_metrics(
                blog_id=self._blog_id,
                user_id=self._user_id,
                platform=self.platform,
                start=start_str,
                end=end_str,
            )
            if platform_metrics:
                result.platform_metrics = platform_metrics
                logger.info(
                    f"[MetricoolScraper] Account metrics for {self.platform}: "
                    f"{list(platform_metrics.keys())}"
                )
        except Exception as exc:
            logger.debug(f"[MetricoolScraper] Platform metrics fetch skipped: {exc}")

        endpoints = _PLATFORM_POST_ENDPOINTS.get(self.platform.lower(), [])

        all_raw_posts: List[Dict[str, Any]] = []

        if endpoints:
            # Platforms with direct /stats/... post list endpoints
            for endpoint in endpoints:
                try:
                    raw = await self._fetch_posts_endpoint(endpoint, start_str, end_str)
                    all_raw_posts.extend(raw)
                    logger.info(
                        f"[MetricoolScraper] {endpoint} returned {len(raw)} items"
                    )
                except Exception as exc:
                    err = f"MetricoolScraper: {endpoint} failed — {exc}"
                    result.add_error(err)
                    logger.warning(err)

            # If the direct endpoints returned 0 items AND this platform has a
            # timeline fallback defined, use it rather than reporting 0 posts.
            # Instagram's v1 reels/posts endpoints return [] for some account configs
            # even when content exists — the v2 timeline API works correctly.
            if not all_raw_posts and self.platform.lower() in _TIMELINE_FALLBACK_ON_EMPTY:
                fallback_subject = _TIMELINE_FALLBACK_ON_EMPTY[self.platform.lower()]
                logger.info(
                    f"[MetricoolScraper] {self.platform}: direct endpoints returned 0 items. "
                    f"Activating timeline fallback (subject={fallback_subject})..."
                )
                try:
                    timeline_posts = await self._fetch_timeline_fallback(
                        start_dt, end_dt, max_posts, subject=fallback_subject
                    )
                    all_raw_posts.extend(timeline_posts)
                    logger.info(
                        f"[MetricoolScraper] Timeline fallback returned {len(timeline_posts)} "
                        f"items for {self.platform}"
                    )
                except Exception as exc:
                    err = (
                        f"MetricoolScraper: timeline fallback failed for {self.platform} — {exc}"
                    )
                    result.add_error(err)
                    logger.warning(err)
        else:
            # Platforms without a dedicated post-list endpoint (TikTok, Twitter, Threads)
            # Use the /v2/analytics/timelines API — requires ISO datetime format
            fallback_subject = _TIMELINE_FALLBACK_ON_EMPTY.get(self.platform.lower(), "")
            try:
                timeline_posts = await self._fetch_timeline_fallback(
                    start_dt, end_dt, max_posts, subject=fallback_subject
                )
                all_raw_posts.extend(timeline_posts)
                logger.info(
                    f"[MetricoolScraper] Timeline fallback returned {len(timeline_posts)} items "
                    f"for {self.platform}"
                )
            except Exception as exc:
                err = f"MetricoolScraper: timeline fallback failed for {self.platform} — {exc}"
                result.add_error(err)
                logger.warning(err)

        # Deduplicate by post_id — must check videoId first (YouTube primary key)
        seen_ids = set()
        unique_posts = []
        for p in all_raw_posts:
            pid = str(
                p.get("videoId") or  # YouTube
                p.get("id") or
                p.get("postId") or
                p.get("uuid") or
                ""
            )
            if pid and pid not in seen_ids:
                seen_ids.add(pid)
                unique_posts.append(p)
            elif not pid:
                # No ID at all — include anyway to avoid silent data loss
                unique_posts.append(p)

        # Convert to RawPostCreate
        for raw_post in unique_posts[:max_posts]:
            try:
                post = self._convert_post(raw_post, account_url)
                result.add_post(post)
            except Exception as exc:
                logger.warning(f"[MetricoolScraper] Conversion failed for post: {exc}")

        logger.info(
            f"[MetricoolScraper] Done: {result.total_scraped} posts for '{self.client_id}' on {self.platform}"
        )
        return result

    # ── Internal helpers ───────────────────────────────────────────────────────

    async def _make_request(
        self,
        method: str,
        endpoint: str,
        params: Optional[Dict[str, Any]] = None,
    ) -> Any:
        """Make a Metricool API request with auth headers."""
        import httpx

        base_url = "https://app.metricool.com/api"
        url = f"{base_url}{endpoint}"

        # Metricool requires blogId + userId in query params on every request
        all_params: Dict[str, Any] = {
            "blogId": self._blog_id,
            "userId": self._user_id,
        }
        if params:
            all_params.update(params)

        headers = {
            "X-Mc-Auth": self._api_token,
            "Content-Type": "application/json",
        }

        for attempt in range(3):
            try:
                async with httpx.AsyncClient(timeout=30.0) as client:
                    resp = await client.request(method, url, headers=headers, params=all_params)

                if resp.status_code == 429:
                    retry_after = int(resp.headers.get("Retry-After", "60"))
                    logger.warning(f"[MetricoolScraper] Rate limited. Waiting {retry_after}s...")
                    await asyncio.sleep(retry_after)
                    continue

                if 200 <= resp.status_code < 300:
                    return resp.json() if resp.text else {}

                raise Exception(f"HTTP {resp.status_code}: {resp.text[:300]}")

            except Exception as exc:
                if attempt < 2:
                    await asyncio.sleep(2 ** attempt)
                else:
                    raise

    async def _resolve_brand(
        self, account_url: str, creds: Dict[str, Any]
    ) -> Optional[tuple]:
        """
        Use MetricoolClient.find_profile() to resolve blog_id + user_id.

        This method correctly handles:
        - Stripping '@' from handles
        - URL normalization and suffix matching
        - No silent fallback to wrong profiles
        """
        try:
            from nexearch.tools.metricool import get_metricool_client

            client = get_metricool_client(access_token=self._api_token)

            # Extract the handle from the account_url (e.g. "partnerships594" from instagram URL)
            handle = self._extract_handle_from_url(account_url)

            profile = await client.find_profile(
                account_url=account_url,
                account_handle=handle,
                platform=self.platform,
            )

            if profile:
                blog_id = str(profile.get("id", ""))
                user_id = str(profile.get("userId", ""))
                if blog_id and user_id:
                    logger.info(
                        f"[MetricoolScraper] Resolved brand: blog_id={blog_id}, "
                        f"user_id={user_id} from profile label='{profile.get('label')}'"
                    )
                    return blog_id, user_id

            # Log all available profiles to help debug mismatch
            all_profiles = await client.list_profiles()
            labels = [p.get("label", "?") for p in all_profiles]
            logger.error(
                f"[MetricoolScraper] Could not match account_url='{account_url}' "
                f"(handle='{handle}', platform='{self.platform}') "
                f"against Metricool profiles: {labels}. "
                f"Ensure the account is connected to this Metricool workspace."
            )

        except Exception as exc:
            logger.error(f"[MetricoolScraper] _resolve_brand failed: {exc}")

        return None

    @staticmethod
    def _extract_handle_from_url(url: str) -> str:
        """
        Extract the username/handle from a social media account URL.

        Examples:
            https://www.instagram.com/partnerships594/  → partnerships594
            https://www.tiktok.com/@tboy.moments        → tboy.moments
            https://www.youtube.com/channel/UCabc123   → ucabc123
            https://www.youtube.com/@TboyChannel        → tboychannel
            https://www.youtube.com/c/TboyChannel       → tboychannel
        """
        import re
        url = (url or "").strip().rstrip("/")
        # Remove scheme + domain
        url = re.sub(r"^https?://(www\.)?[^/]+/", "", url)
        # Strip leading @
        url = url.lstrip("@")
        # Skip YouTube / TikTok path prefixes (channel, c, user)
        parts = url.split("/")
        if parts and parts[0].lower() in ("channel", "c", "user"):
            parts = parts[1:]
        handle = "/".join(parts).split("?")[0].split("/")[0]
        return handle.lower()

    async def _fetch_posts_endpoint(
        self, endpoint: str, start: str, end: str
    ) -> List[Dict[str, Any]]:
        """Fetch posts from a /stats/.../posts endpoint."""
        sort_col = _POST_SORT_COL.get(endpoint, "engagement")
        data = await self._make_request(
            "GET",
            endpoint,
            params={"start": int(start), "end": int(end), "sortcolumn": sort_col},
        )
        if isinstance(data, list):
            return data
        if isinstance(data, dict):
            return data.get("data", data.get("posts", []))
        return []

    async def _fetch_timeline_fallback(
        self, start_dt: datetime, end_dt: datetime, max_posts: int,
        subject: str = "",
    ) -> List[Dict[str, Any]]:
        """
        Pull analytics timeline from /v2/analytics/timelines.
        Used for platforms without a direct post-list endpoint AND as a fallback
        when the direct endpoint returns 0 items (e.g. Instagram with some account configs).

        CONFIRMED via live API testing:
        - Instagram reels: network=INSTAGRAM, subject=reels, metric=interactions → WORKS
        - TikTok video:    network=TIKTOK,    subject=video, metric=interactions → WORKS
        - Fallback:        no subject param   → metric=interactions only (TikTok generic)

        Response shape: {"data": [{"metric": "interactions", "values": [{"dateTime": ..., "value": ...}]}]}
        """
        network = _PLATFORM_NETWORK_NAME.get(self.platform.lower(), self.platform.upper())

        # ISO datetime format required by /v2/analytics/timelines
        from_str = start_dt.strftime("%Y-%m-%dT%H:%M:%S")
        to_str   = end_dt.strftime("%Y-%m-%dT%H:%M:%S")

        params: Dict[str, Any] = {
            "network": network,
            "metric":  "interactions",
            "from":    from_str,
            "to":      to_str,
        }
        # subject param is required for Instagram, optional for others
        if subject:
            params["subject"] = subject

        try:
            data = await self._make_request(
                "GET",
                "/v2/analytics/timelines",
                params=params,
            )
        except Exception as exc:
            logger.warning(
                f"[MetricoolScraper] Timeline endpoint failed for {self.platform} "
                f"(subject={subject or 'none'}): {exc}"
            )
            return []

        # Parse the actual response structure:
        # {"data": [{"metric": "interactions", "values": [{"dateTime": "...", "value": 0.0}]}]}
        posts = []
        if isinstance(data, dict):
            series_list = data.get("data", [])
            if series_list and isinstance(series_list, list):
                series = series_list[0]
                values = series.get("values", []) if isinstance(series, dict) else []
                for entry in values:
                    if not isinstance(entry, dict):
                        continue
                    date_str = entry.get("dateTime", "")
                    value    = float(entry.get("value") or 0)
                    content_type = subject or "content"
                    post_key = f"{network}_{content_type}_{date_str}"
                    posts.append({
                        "id":            post_key,
                        "postId":        post_key,
                        "network":       network,
                        "publishedDate": date_str,
                        "interactions":  int(value),
                        "format":        subject or "video",  # reels→reel, video→video, etc.
                        "_synthetic":    True,
                        "_subject":      content_type,
                    })

        logger.info(
            f"[MetricoolScraper] Timeline for {self.platform} "
            f"(subject={subject or 'interactions'}) returned {len(posts)} daily entries"
        )
        return posts

    def _convert_post(self, raw: Dict[str, Any], account_url: str) -> RawPostCreate:
        """
        Convert a Metricool API post dict → RawPostCreate.
        Handles field names from all supported response types:
        - /stats/youtube/videos : videoId, title, publishedAt(ms), watchUrl, duration
        - /stats/instagram/...  : text/caption, url, publishedDate
        - /v2/analytics/timelines (synthetic): publishedDate, interactions
        """
        import re

        # ── Post ID ─────────────────────────────────────────────────────────────
        post_id = str(
            raw.get("videoId") or      # YouTube
            raw.get("id") or
            raw.get("postId") or
            raw.get("uuid") or
            f"metricool_{self.platform}_{hash(str(raw))}"
        )

        # ── Timestamp ───────────────────────────────────────────────────────────
        posted_at = None
        for key in ("publishedAt", "publishedDate", "created", "timestamp", "date", "dateTime"):
            val = raw.get(key)
            if val:
                try:
                    if isinstance(val, (int, float)) and val > 1e9:
                        # Unix timestamp in milliseconds (YouTube uses ms)
                        posted_at = datetime.fromtimestamp(val / 1000, tz=timezone.utc)
                    else:
                        date_str = str(val).strip()
                        if re.match(r"^\d{8}$", date_str):
                            posted_at = datetime.strptime(date_str, "%Y%m%d").replace(tzinfo=timezone.utc)
                        else:
                            # Handle ISO with timezone offset like +0100
                            date_str = re.sub(r"([+-])(\d{2})(\d{2})$", r"\1\2:\3", date_str)
                            posted_at = datetime.fromisoformat(date_str.replace("Z", "+00:00"))
                    break
                except Exception:
                    pass

        # ── Metrics ─────────────────────────────────────────────────────────────
        def _int(val, *fallback_keys) -> int:
            v = raw.get(val)
            if v is None:
                for fk in fallback_keys:
                    v = raw.get(fk)
                    if v is not None:
                        break
            try:
                return int(float(v or 0))
            except (TypeError, ValueError):
                return 0

        likes        = _int("likes")
        comments     = _int("comments")
        shares       = _int("shares") or None
        saves        = _int("saved", "saves") or None
        views        = _int("views", "videoViews", "videoviews") or None
        reach        = _int("reach") or None
        impressions  = _int("impressions") or None
        interactions = _int("interactions")
        duration_s   = _int("duration", "averageViewDuration") or None

        metrics = PostMetrics(
            likes=likes,
            comments=comments,
            shares=shares,
            saves=saves,
            views=views,
            reach=reach,
            impressions=impressions,
        )

        # ── Caption / Title ─────────────────────────────────────────────────────
        # YouTube has title+description; Instagram/TikTok have text/caption
        title   = str(raw.get("title", "") or "")
        caption = str(raw.get("text", raw.get("caption", raw.get("description", raw.get("message", "")))) or "")
        full_caption = (f"{title}\n{caption}").strip() if title else caption

        # ── Post URL ────────────────────────────────────────────────────────────
        post_url = str(
            raw.get("watchUrl") or      # YouTube
            raw.get("url") or
            raw.get("postUrl") or
            account_url
        ) or account_url

        # ── Thumbnail ───────────────────────────────────────────────────────────
        thumbnail = str(raw.get("thumbnailUrl", raw.get("thumbnail", "")) or "")

        # ── Format detection ────────────────────────────────────────────────────
        raw_type = str(raw.get("videoType", raw.get("type", raw.get("format", raw.get("kind", "")))) or "").lower()
        fmt_map = {
            "reel": "reel", "reels": "reel",
            "video": "video", "videos": "video",
            "long": "video", "short": "short",
            "image": "image", "photo": "image", "carousel": "carousel",
            "story": "story", "stories": "story",
            "tweet": "tweet", "thread": "thread",
        }
        # YouTube always produces videos; synthetic timeline = aggregation
        if self.platform == "youtube":
            default_fmt = "video"
        elif raw.get("_synthetic"):
            default_fmt = "video"
        else:
            default_fmt = "video" if views else "image"
        fmt = fmt_map.get(raw_type, default_fmt)

        # ── Hashtags ────────────────────────────────────────────────────────────
        hashtags = [
            tag.lstrip("#")
            for tag in re.findall(r"#[\w\u00C0-\u024F]+", full_caption)
        ]

        # ── Engagement rate ─────────────────────────────────────────────────────
        engagement_rate = self._compute_engagement_rate(
            likes=likes,
            comments=comments,
            shares=shares or 0,
            saves=saves,
            views=views,
        )

        day_of_week, hour_of_day = self._extract_day_hour(posted_at)

        return RawPostCreate(
            post_id=post_id,
            platform=self.platform,
            account_id=self._blog_id or self.client_id,
            url=post_url,
            format=fmt,
            title=title,
            caption=full_caption,
            hashtags=hashtags,
            thumbnail_url=thumbnail or None,
            duration_seconds=float(duration_s) if duration_s else None,
            posted_at=posted_at,
            day_of_week=day_of_week,
            hour_of_day=hour_of_day,
            metrics=metrics,
            engagement_rate=engagement_rate,
            scrape_method=self.scrape_method_name,
            raw_json=json.dumps(raw, default=str),
        )
