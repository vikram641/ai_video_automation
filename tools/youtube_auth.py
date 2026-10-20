"""Ek baar local chalao: YouTube ka refresh token nikal ke seedha .env mein save karta hai.

    .venv/bin/python tools/youtube_auth.py path/to/client_secret.json

Browser khulega → YouTube channel wala Google account (aur pokopeai channel) chuno → Allow.
Token screen par print nahi hota.
"""
import json
import sys
from pathlib import Path

from google_auth_oauthlib.flow import InstalledAppFlow

SCOPES = ["https://www.googleapis.com/auth/youtube"]
ENV = Path(__file__).resolve().parent.parent / ".env"

if len(sys.argv) != 2:
    sys.exit(__doc__)

flow = InstalledAppFlow.from_client_secrets_file(sys.argv[1], SCOPES)
creds = flow.run_local_server(port=0, prompt="consent select_account", access_type="offline")
if not creds.refresh_token:
    sys.exit("❌ Refresh token nahi mila — dobara chalao (consent screen par Allow zaroor karna).")

client = json.load(open(sys.argv[1]))
client = client.get("installed") or client.get("web")
values = {
    "YOUTUBE_CLIENT_ID": client["client_id"],
    "YOUTUBE_CLIENT_SECRET": client["client_secret"],
    "YOUTUBE_REFRESH_TOKEN": creds.refresh_token,
}
lines = ENV.read_text().splitlines() if ENV.exists() else []
out = []
for line in lines:
    key = line.split("=", 1)[0]
    out.append(f"{key}={values.pop(key)}" if key in values else line)
out += [f"{k}={v}" for k, v in values.items()]
ENV.write_text("\n".join(out) + "\n")

from googleapiclient.discovery import build  # noqa: E402

ch = build("youtube", "v3", credentials=creds, cache_discovery=False).channels().list(part="snippet", mine=True).execute()
names = [c["snippet"]["title"] for c in ch.get("items", [])]
print(f"✅ YouTube token .env mein save ho gaya. Channel: {', '.join(names) or '(koi channel nahi mila!)'}")
