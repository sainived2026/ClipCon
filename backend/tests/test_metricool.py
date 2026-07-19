import sys
import os
from sqlalchemy import create_engine
from sqlalchemy.sql import text
import json
import asyncio
from nexearch.tools.metricool import get_metricool_client

engine = create_engine('sqlite:///backend/nexclip.db')
with engine.connect() as conn:
    res = conn.execute(text('SELECT credentials FROM clients WHERE name = "tboy"')).fetchone()
    if not res:
        print("Tboy client not found in db!")
        sys.exit(1)
    creds = json.loads(res[0])
    token = creds.get('metricool_api_key')
    print('Token found:', bool(token))

async def main():
    client = get_metricool_client(access_token=token)
    profiles = await client.list_profiles()
    print('PROFILES:', json.dumps(profiles, indent=2))

asyncio.run(main())
