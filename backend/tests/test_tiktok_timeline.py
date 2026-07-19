import sys
sys.path.insert(0, '.')
import asyncio
from nexearch.tools.metricool import get_metricool_client
from nexearch.data.client_store import ClientDataStore
import httpx
from datetime import datetime, timezone, timedelta

store = ClientDataStore('tboy')
creds = store.get_credentials('youtube')
token = creds.get('metricool_api_key')

async def main():
    headers = {"X-Mc-Auth": token, "Content-Type": "application/json"}
    base_url = "https://app.metricool.com/api"
    blogId = "5748339"
    userId = "4453754"
    
    ep = "/v2/analytics/timelines"
    
    end_dt = datetime.now(timezone.utc)
    start_dt = end_dt - timedelta(days=90)
    
    start_str = start_dt.strftime("%Y-%m-%dT%H:%M:%S")
    end_str = end_dt.strftime("%Y-%m-%dT%H:%M:%S")

    params = {
        "blogId": blogId, "userId": userId,
        "network": "TIKTOK", "metric": "interactions",
        "from": start_str, "to": end_str
    }
    
    async with httpx.AsyncClient() as client:
        res = await client.get(f"{base_url}{ep}", headers=headers, params=params)
        print(f"GET {ep} -> {res.status_code}")
        if res.status_code == 200:
            print("  Success! Data:", res.json())
        else:
            print("  Error:", res.text)

asyncio.run(main())
