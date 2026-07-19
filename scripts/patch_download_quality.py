"""
Patch download_service.py:
1. Remove player_client=web  → lets yt-dlp use default client hierarchy (gives 1080p)
2. Remove --js-runtimes node → deno is auto-detected via PATH
3. Improve format string      → no ext restriction, WebM/MP4 both allowed, then merged
"""
import re

path = "/home/ubuntu/NexClip/backend/app/services/download_service.py"
c = open(path, encoding="utf-8").read()

# ── Patch the extractor_parts list: remove player_client=web ──────────────
c = re.sub(
    r'extractor_parts\s*=\s*\["player_client=web"\]',
    'extractor_parts = []  # no forced client → default hierarchy gives 1080p',
    c
)

# ── Remove --js-runtimes node line (any variant) ──────────────────────────
c = re.sub(
    r'\s*"--js-runtimes",\s*f?"node:[^"]*",\s*\n',
    '\n',
    c
)
# Also remove any section comment above it
c = re.sub(
    r'\s*# -- JS runtime for n-challenge.*\n',
    '\n',
    c
)

# ── Fix format string: remove [ext=mp4] restriction, add bestvideo+bestaudio fallback ──
old_fmt = (
    '"bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]"\n'
    '                "/bestvideo[height<=1080]+bestaudio"\n'
    '                "/best[height<=1080]"\n'
    '                "/best"'
)
new_fmt = (
    '"bestvideo[height<=1080]+bestaudio[ext=m4a]"\n'
    '                "/bestvideo[height<=1080]+bestaudio"\n'
    '                "/bestvideo+bestaudio"\n'
    '                "/best"'
)
if old_fmt in c:
    c = c.replace(old_fmt, new_fmt)
    print("✓ Format string updated")
else:
    print("⚠ Format string not found (may already be patched)")

open(path, "w", encoding="utf-8").write(c)

# ── Verify ────────────────────────────────────────────────────────────────
print("\n=== Verification (lines 195-230) ===")
lines = c.split("\n")
for i, line in enumerate(lines[194:230], 195):
    print(f"{i}: {line}")
