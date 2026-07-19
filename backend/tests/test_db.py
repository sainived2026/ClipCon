import sys
import os
from sqlalchemy import create_engine
from sqlalchemy.sql import text
import json

engine = create_engine('sqlite:///backend/nexclip.db')
with engine.connect() as conn:
    # Let's list tables first to see why clients table is missing
    tables = conn.execute(text("SELECT name FROM sqlite_master WHERE type='table';")).fetchall()
    print("Tables:", [t[0] for t in tables])
    
    if 'clients' in [t[0] for t in tables]:
        res = conn.execute(text("SELECT id, name, credentials FROM clients WHERE name = 'tboy'")).fetchone()
        if res:
            creds = json.loads(res[2])
            print("DB CRED:", creds)
        else:
            print("Tboy not found in clients")
