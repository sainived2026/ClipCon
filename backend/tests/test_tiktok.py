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
        "/stats/tiktok/tiktoks",
        "/stats/tiktok/list",
    ]
    
    async with httpx.AsyncClient() as client:
        for ep in endpoints:
            params = {
                "blogId": blogId, "userId": userId,
                "start": "20260123", "end": "20260423"
            }
            res = await client.get(f"{base_url}{ep}", headers=headers, params=params)
            print(f"GET {ep} -> {res.status_code}")
            if res.status_code == 200:
                print("  Success!")

        # Fix timeline endpoint test
        ep = "/v2/analytics/timelines"
        params = {
            "blogId": blogId, "userId": userId,
            "network": "TIKTOK", "metric": "interactions",
            "from": "20260123", "to": "20260423"
        }
        res = await client.get(f"{base_url}{ep}", headers=headers, params=params)
        print(f"GET {ep} -> {res.status_code}")
        if res.status_code != 200:
            print("  Error:", res.text)

asyncio.run(main())
