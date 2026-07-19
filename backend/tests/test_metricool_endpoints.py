import sys
sys.path.insert(0, '.')
import asyncio
from nexearch.tools.metricool import get_metricool_client
from nexearch.data.client_store import ClientDataStore
import httpx

store = ClientDataStore('tboy')
creds = store.get_credentials('youtube')
token = creds.get('metricool_api_key')

async def main():
    headers = {"X-Mc-Auth": token, "Content-Type": "application/json"}
    base_url = "https://app.metricool.com/api"
    
    blogId = "5748339"
    userId = "4453754"
    
    endpoints = [
        "/stats/tiktok/videos",
        "/stats/tiktok/posts",
        "/stats/youtube/videos",
        "/stats/youtube/posts",
        "/stats/instagram/reels",
        "/stats/instagram/posts",
        "/v2/analytics/timelines",
    ]
    
    async with httpx.AsyncClient() as client:
        for ep in endpoints:
            if 'timelines' in ep:
                params = {
                    "blogId": blogId, "userId": userId,
                    "network": "tiktok", "metric": "interactions",
                    "from": "20260123", "to": "20260423"
                }
            else:
                params = {
                    "blogId": blogId, "userId": userId,
                    "start": "20260123", "end": "20260423"
                }
            res = await client.get(f"{base_url}{ep}", headers=headers, params=params)
            print(f"GET {ep} -> {res.status_code}")
            if res.status_code == 200:
                data = res.json()
                if isinstance(data, dict):
                    print(f"  Keys: {list(data.keys())}")
                    if 'data' in data: print(f"  Data len: {len(data['data'])}")
                    if 'posts' in data: print(f"  Posts len: {len(data['posts'])}")
                elif isinstance(data, list):
                    print(f"  List len: {len(data)}")

asyncio.run(main())
