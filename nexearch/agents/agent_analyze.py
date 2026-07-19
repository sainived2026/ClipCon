"""
Nexearch — Agent 2: Content Analysis Agent
Sends posts in chunks of up to BATCH_SIZE per LLM call.
Gemini 3.1 Flash Lite has 1M input context and 64K output tokens.
Using 60,000 max_output_tokens per chunk prevents the 'truncated JSON repair'
warning that was caused by the old 8,000-token cap.
STT transcription is DISABLED — analysis is based on captions, titles,
hashtags, format, posting time, and full engagement metrics.
"""

import json
import asyncio
from typing import List, Dict, Any, Optional
from loguru import logger

from nexearch.agents.state import PipelineState
from nexearch.tools.llm_router import get_nexearch_llm
from nexearch.config import get_nexearch_settings

settings = get_nexearch_settings()


BATCH_ANALYSIS_SYSTEM_PROMPT = """\
You are Nexearch Content Analyst — an expert in social media content strategy and audience psychology.
You will receive a numbered list of posts (Clip 1, Clip 2 … Clip N) scraped from a
{platform} account. For each post you receive: title, caption, hashtags, posted date/time,
format (reel/video/image/story), and full engagement metrics (views, likes, comments, shares,
saves, reach, impressions, interactions). Analyze every dimension.

For EVERY clip return one JSON object inside a top-level "clips" array.
Each object MUST match this exact schema:

{{
  "clip_number": 1,
  "post_id": "<post_id>",
  "hook": {{
    "first_line": "",
    "hook_type": "question|contrarian|statistic|story_open|bold_claim|how_to|list_tease|fear|desire|humor|shock|relatable_pain|authority|challenge|curiosity_gap|social_proof|before_after",
    "hook_strength_score": 0,
    "hook_analysis": "",
    "rewrite_suggestion": ""
  }},
  "caption_structure": {{
    "total_word_count": 0,
    "line_break_pattern": "dense|punchy_short|mixed|single_block",
    "uses_emojis": false,
    "has_cta": false,
    "cta_type": "",
    "cta_strength": 0,
    "caption_length_category": "micro|short|medium|long|essay"
  }},
  "content_analysis": {{
    "primary_topic": "",
    "content_category": "educational|motivational|entertaining|promotional|behind_scenes|testimonial|trend_based|storytelling|controversial|tutorial|personal|news|opinion|how_to|listicle|challenge|duet",
    "format_effectiveness": 0,
    "pacing_style": "fast_cut|medium|slow_build|static|n/a",
    "visual_energy": "high|medium|low|n/a"
  }},
  "audience_psychology": {{
    "primary_emotional_trigger": "",
    "pain_point_addressed": "",
    "desire_addressed": "",
    "scroll_stop_mechanism": "",
    "shareability_reason": ""
  }},
  "writing_quality": {{
    "title_quality_score": 0,
    "caption_quality_score": 0,
    "writing_style": "professional|casual|storytelling|formal|conversational|humorous",
    "power_words_used": []
  }},
  "performance_insights": {{
    "strongest_metric": "views|likes|comments|shares|saves|reach|impressions",
    "engagement_pattern": "viral_spike|steady_burn|comment_heavy|share_heavy|save_heavy|view_heavy",
    "best_posting_time": "<day> <hour>h",
    "saves_to_likes_ratio": 0.0,
    "comments_to_views_ratio": 0.0
  }},
  "engagement_tier": "S|A|B|C",
  "tier_rationale": "1-sentence reason for tier based on ALL the raw metrics provided"
}}

Tier rules (rank by engagement velocity relative to account average):
  S Tier — top ~10 % by engagement velocity (likes+comments*2+shares*3+saves*2 per 1k views)
  A Tier — top ~25 %
  B Tier — middle 50 %
  C Tier — bottom 25 %

RECORD PATTERNS for DNA extraction:
- Hooks used on S/A tier posts
- Topics and formats that drive saves vs shares vs comments
- Posting time patterns of high performers
- Caption structures with highest engagement

RETURN ONLY VALID JSON:  {{"clips": [...]}}
No markdown fences, no extra keys, no extra text.\
"""


# STT transcription is disabled. The function is kept as a stub so that
# any external references (e.g. tests) do not break at import time.
def _stt_transcribe(video_url: str) -> str:  # noqa: ARG001
    """STT is disabled — always returns an empty string."""
    return ""


class ContentAnalysisAgent:
    """
    Agent 2 — Content Analysis
    Sends posts in chunks of BATCH_SIZE per LLM call with full metric context.
    STT is disabled — analysis uses captions, titles, hashtags, format, time,
    and all available engagement metrics (views, likes, comments, shares,
    saves, reach, impressions, interactions).
    """

    NAME = "content_analysis_agent"

    # Posts per LLM call — empirically calibrated.
    # Despite Gemini Flash having 1M input / 64K output tokens, testing shows
    # gemini-3.1-flash-lite-preview limits its own analysis scope: when given
    # 50 posts it only outputs 1-10 clips. With BATCH_SIZE=10 it reliably
    # outputs all 10 (100% hit rate, ~19K chars per call = ~4,750 tokens).
    # We trade more calls for guaranteed coverage.
    BATCH_SIZE     = settings.NEXEARCH_ANALYSIS_BATCH_SIZE
    MAX_OUT_TOKENS = settings.NEXEARCH_ANALYSIS_MAX_TOKENS

    # Retry config for transient 503 / overload errors
    CHUNK_MAX_RETRIES  = 3
    CHUNK_RETRY_DELAY  = 5    # seconds (doubles each attempt: 5 → 10 → 20)

    # How many tokens of caption / description we embed per post
    CAPTION_LIMIT = 700
    DESC_LIMIT    = 300

    def __init__(self):
        self._llm = get_nexearch_llm()

    # ── public entry-point ────────────────────────────────────────────────────
    async def run(self, state: PipelineState) -> PipelineState:
        posts = state.raw_posts
        logger.info(f"[Agent 2] Content Analysis — {len(posts)} posts to analyse")
        state.update_progress("analyze", 20, f"Preparing {len(posts)} posts for analysis...")

        if not posts:
            state.add_error("No posts to analyze")
            return state

        # STT is disabled — proceed directly to chunked LLM analysis.
        system = BATCH_ANALYSIS_SYSTEM_PROMPT.replace("{platform}", state.platform)

        # ── Chunk into BATCH_SIZE groups ─────────────────────────────────────
        # Gemini 3.1 Flash Lite: 1M input tokens, 64K output tokens.
        # Each chunk ≤ BATCH_SIZE posts → output ≤ BATCH_SIZE × ~450 tok ≤ 23K → no truncation.
        chunks = [
            posts[i : i + self.BATCH_SIZE]
            for i in range(0, len(posts), self.BATCH_SIZE)
        ]
        total_chunks = len(chunks)
        logger.info(
            f"[Agent 2] {len(posts)} posts → {total_chunks} chunk(s) of ≤{self.BATCH_SIZE}"
        )

        all_clips: list = []

        for chunk_idx, chunk in enumerate(chunks, start=1):
            pct = 32 + int(60 * chunk_idx / total_chunks)  # progress 32→92 %
            state.update_progress(
                "analyze", pct,
                f"Chunk {chunk_idx}/{total_chunks}: analysing {len(chunk)} clips..."
            )

            user_msg = self._build_batch_prompt(chunk, state.platform, state.platform_metrics)

            # ── retry loop: up to CHUNK_MAX_RETRIES attempts with exponential backoff ──
            result = None
            last_exc: Exception | None = None
            for attempt in range(self.CHUNK_MAX_RETRIES + 1):
                try:
                    result = self._llm.generate_json(
                        system_prompt=system,
                        user_message=user_msg,
                        temperature=0.2,
                        max_tokens=self.MAX_OUT_TOKENS,
                    )
                    break   # success — stop retrying
                except Exception as exc:
                    last_exc = exc
                    if attempt < self.CHUNK_MAX_RETRIES:
                        wait = self.CHUNK_RETRY_DELAY * (2 ** attempt)  # 5s, 10s, 20s
                        logger.warning(
                            f"[Agent 2] Chunk {chunk_idx}/{total_chunks} attempt "
                            f"{attempt+1} failed ({exc}). Retrying in {wait}s..."
                        )
                        await asyncio.sleep(wait)
                    else:
                        err = (
                            f"Chunk {chunk_idx}/{total_chunks} failed after "
                            f"{self.CHUNK_MAX_RETRIES+1} attempts: {last_exc}"
                        )
                        state.add_error(err)
                        logger.error(f"[Agent 2] {err}")

            if result is None:
                continue

            # Parse this chunk's clips
            if isinstance(result, dict) and "clips" in result:
                raw_clips = result["clips"]
            elif isinstance(result, list):
                raw_clips = result
            else:
                logger.warning(
                    f"[Agent 2] Chunk {chunk_idx} unexpected shape: {type(result)} — skipping"
                )
                continue

            # Attach engagement_rate from raw post data
            post_map = {p.get("post_id", ""): p for p in chunk}
            for clip in raw_clips:
                if not isinstance(clip, dict):
                    continue
                pid = clip.get("post_id", "")
                clip["engagement_rate"] = post_map.get(pid, {}).get("engagement_rate", 0.0)
                all_clips.append(clip)

            logger.info(
                f"[Agent 2] Chunk {chunk_idx}/{total_chunks}: "
                f"{len(raw_clips)}/{len(chunk)} clips analysed"
            )


        state.analyzed_posts = all_clips
        state.analysis_total = len(all_clips)
        state.update_progress(
            "analyze", 92,
            f"Analysed {state.analysis_total}/{len(posts)} posts across {total_chunks} chunk(s)"
        )
        logger.info(f"[Agent 2] Batch analysis complete: {state.analysis_total} clips analysed")
        return state

    # ── helpers ────────────────────────────────────────────────────────────────
    @staticmethod
    def _engagement_velocity(post: Dict) -> float:
        views    = post.get("views") or post.get("view_count") or 0
        likes    = post.get("likes") or post.get("like_count") or 0
        comments = post.get("comments") or post.get("comment_count") or 0
        shares   = post.get("shares") or post.get("share_count") or 0
        saves    = post.get("saves") or post.get("save_count") or 0
        if views > 0:
            return (likes + comments * 2 + shares * 3 + saves * 2) / views * 1000
        return float(likes + comments + shares + saves)

    def _build_batch_prompt(
        self, posts: List[Dict], platform: str,
        platform_metrics: Optional[Dict] = None,
    ) -> str:
        lines = [
            f"Platform: {platform}",
            f"Total clips: {len(posts)}",
        ]

        # ── Account-level context from Metricool /v2/analytics/timelines ─────
        # Provides the LLM with baseline reference numbers for accurate tier scoring.
        if platform_metrics:
            lines.append("")
            lines.append("Account Overview (use as benchmark for tier ranking):")
            field_labels = {
                "followers":          "Followers",
                "followerCount":      "Followers",
                "followersCount":     "Followers",
                "reel_interactions":  "Total Reel Interactions (period)",
                "post_interactions":  "Total Post Interactions (period)",
                "video_interactions": "Total Video Interactions (period)",
                "tweet_interactions": "Total Tweet Interactions (period)",
                "total_views":        "Total Views (period)",
            }
            added = 0
            for key, label in field_labels.items():
                val = platform_metrics.get(key)
                if val is not None:
                    lines.append(f"  {label}: {val}")
                    added += 1
            if added == 0:
                for k, v in list(platform_metrics.items())[:8]:
                    if isinstance(v, (int, float, str)):
                        lines.append(f"  {k}: {v}")

        lines += [
            "",
            "Analyze every clip below and return results in the exact JSON schema.",
            "─" * 60,
        ]

        for i, post in enumerate(posts, start=1):
            pid          = post.get("post_id", f"idx_{i}")
            views        = post.get("views") or post.get("view_count", 0)
            likes        = post.get("likes") or post.get("like_count", 0)
            comments     = post.get("comments") or post.get("comment_count", 0)
            shares       = post.get("shares") or post.get("share_count", 0)
            saves        = post.get("saves") or post.get("save_count", 0)
            reach        = post.get("reach") or 0
            impressions  = post.get("impressions") or 0
            interactions = post.get("interactions") or 0
            fmt          = post.get("format", "") or ""
            posted_at    = post.get("posted_at") or ""
            caption      = str(post.get("caption", ""))[:self.CAPTION_LIMIT]
            desc         = str(post.get("description", ""))[:self.DESC_LIMIT]
            title        = str(post.get("title", ""))[:200]
            hashtags     = post.get("hashtags", [])
            if isinstance(hashtags, str):
                hashtags = hashtags[:200]
            else:
                hashtags = ", ".join(hashtags[:20])

            # Build compact, dense metrics line
            metrics_parts = [
                f"views: {views}", f"likes: {likes}",
                f"comments: {comments}", f"shares: {shares}",
            ]
            if saves:       metrics_parts.append(f"saves: {saves}")
            if reach:       metrics_parts.append(f"reach: {reach}")
            if impressions: metrics_parts.append(f"impressions: {impressions}")
            if interactions and not (views or likes):
                # Synthetic/timeline post — interactions is the only engagement signal
                metrics_parts = [f"interactions: {interactions}"]

            block = [
                f"── Clip {i} ────────────────────────────────────",
                f"post_id: {pid}",
                "  ".join(metrics_parts),
                f"engagement_rate: {post.get('engagement_rate', 0.0):.4f}",
            ]
            if fmt:        block.append(f"format: {fmt}")
            if posted_at:  block.append(f"posted_at: {posted_at}")
            if title:      block.append(f"title: {title}")
            if caption:    block.append(f"caption: {caption}")
            if desc:       block.append(f"description: {desc}")
            if hashtags:   block.append(f"hashtags: {hashtags}")

            lines.extend(block)
            lines.append("")

        return "\n".join(lines)
