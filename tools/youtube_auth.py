"""Ek baar local chalao: YouTube ka refresh token nikalta hai.

    python tools/youtube_auth.py path/to/client_secret.json

Browser khulega → apna YouTube channel wala Google account chuno → Allow.
Jo 3 values print hongi unhe .env / GitHub Secrets mein daal do.
"""
import json
import sys

from google_auth_oauthlib.flow import InstalledAppFlow

SCOPES = ["https://www.googleapis.com/auth/youtube"]

if len(sys.argv) != 2:
    sys.exit(__doc__)

flow = InstalledAppFlow.from_client_secrets_file(sys.argv[1], SCOPES)
creds = flow.run_local_server(port=0, prompt="consent", access_type="offline")
info = json.load(open(sys.argv[1]))
client = info.get("installed") or info.get("web")
print("\nYOUTUBE_CLIENT_ID=" + client["client_id"])
print("YOUTUBE_CLIENT_SECRET=" + client["client_secret"])
print("YOUTUBE_REFRESH_TOKEN=" + creds.refresh_token)
