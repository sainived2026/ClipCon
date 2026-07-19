"""Verification test — checks zero data loss across Scrape → Analyze → Score."""
import asyncio
import sys
from datetime import datetime

sys.path.insert(0, ".")
from dotenv import load_dotenv
load_dotenv(".env", override=False)


async def run_platform(client_id, platform, url):
    from nexearch.data.client_store import ClientDataStore
    from nexearch.agents.pipeline import NexearchPipeline

    store = ClientDataStore(client_id)
    creds = store.get_credentials(platform)
    manifest = store.get_manifest() or {}
    pipeline = NexearchPipeline()
    return await pipeline.run(
        client_id=client_id,
        account_url=url,
        platform=platform,
        account_handle=manifest.get("account_handle", client_id),
        scraping_method="metricool",
        publishing_method="metricool",
        credentials=creds,
        platform_credentials={platform: creds},
        max_posts=250,
        skip_publish=True,
        analysis_only=True,
        enable_universal_evolution=True,
    )


async def main():
    platforms = {
        "instagram": "https://www.instagram.com/partnerships594/",
        "youtube":   "https://www.youtube.com/channel/UCbQ6sceqrlKojnaykiDnmIQ",
        "tiktok":    "https://www.tiktok.com/@tboy.moments",
    }

    overall_start = datetime.now()
    total_scraped = total_analyzed = total_scored = total_errors = 0

    for platform, url in platforms.items():
        ts = datetime.now().strftime("%H:%M:%S")
        print(f"\n[{ts}] Starting {platform.upper()}...")
        try:
            state = await run_platform("tboy", platform, url)

            scraped  = state.scrape_total
            analyzed = state.analysis_total
            scored   = len(state.scored_posts or [])
            errors   = len(state.errors or [])
            tier     = state.tier_distribution or {}

            total_scraped  += scraped
            total_analyzed += analyzed
            total_scored   += scored
            total_errors   += errors

            gap_analyze = scraped - analyzed
            gap_score   = analyzed - scored

            print(f"  Status   : {state.current_stage}")
            print(f"  Scraped  : {scraped}")
            print(f"  Analyzed : {analyzed}   (dropped={gap_analyze})")
            print(f"  Scored   : {scored}   (dropped={gap_score})")
            print(f"  Tiers    : S={tier.get('S',0)} A={tier.get('A',0)} B={tier.get('B',0)} C={tier.get('C',0)}")
            print(f"  Errors   : {errors}")

            if gap_analyze == 0 and gap_score == 0:
                print("  => OK  Zero data loss")
            else:
                if gap_analyze > 0:
                    print(f"  => WARN {gap_analyze} posts LOST in analysis!")
                if gap_score > 0:
                    print(f"  => WARN {gap_score} posts LOST in scoring!")

        except Exception as exc:
            total_errors += 1
            print(f"  => CRASH: {exc}")

    secs = (datetime.now() - overall_start).total_seconds()
    print("\n" + "=" * 60)
    print(f"  Platforms Tested : {len(platforms)}/3")
    print(f"  Total Scraped    : {total_scraped}")
    print(f"  Total Analyzed   : {total_analyzed}  (lost: {total_scraped - total_analyzed})")
    print(f"  Total Scored     : {total_scored}  (lost: {total_analyzed - total_scored})")
    print(f"  Total Errors     : {total_errors}")
    print(f"  Duration         : {secs:.1f}s")
    print("=" * 60)

    if total_scraped == total_analyzed == total_scored:
        print("  RESULT: PERFECT — Zero data loss across the full pipeline!")
    elif total_analyzed == total_scraped:
        print("  RESULT: Analysis OK — scoring drop detected, check logs")
    else:
        print("  RESULT: DATA LOSS DETECTED — review warnings above")


if __name__ == "__main__":
    asyncio.run(main())
