import sys
import os
sys.path.insert(0, '.')
from dotenv import load_dotenv
load_dotenv('.env', override=False)
from nexearch.data.client_store import ClientDataStore
import asyncio
from nexearch.tools.metricool import get_metricool_client
import json

store = ClientDataStore('tboy')
creds = store.get_credentials('youtube')
token = creds.get('metricool_api_key')

async def main():
    client = get_metricool_client(access_token=token)
    profiles = await client.list_profiles()
    print('PROFILES:', json.dumps(profiles, indent=2))

asyncio.run(main())
