"""Long-lived User token paste karo → Page token, Page ID, Instagram ID nikal ke .env mein save.

    .venv/bin/python tools/meta_setup.py

Token screen par nahi dikhega (hidden input).
"""
import getpass
import sys
from datetime import datetime
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from pipeline.config import CFG  # noqa: E402

G = f"https://graph.facebook.com/{CFG['publish']['graph_api_version']}"
NEEDED = {"pages_show_list", "pages_read_engagement", "pages_manage_posts",
          "instagram_basic", "instagram_content_publish", "instagram_manage_comments"}


def get(path, **params):
    body = requests.get(f"{G}/{path}", params=params, timeout=30).json()
    if "error" in body:
        sys.exit(f"❌ {body['error'].get('message')}")
    return body


user_token = getpass.getpass("Long-lived User token paste karo (dikhega nahi) aur Enter: ").strip()

perms = get("me/permissions", access_token=user_token)["data"]
granted = {p["permission"] for p in perms if p["status"] == "granted"}
missing = NEEDED - granted
if missing:
    print(f"⚠️ Ye permissions token mein nahi hain: {', '.join(sorted(missing))}")
    print("   Graph API Explorer mein inhe bhi tick karke token dobara Generate karo.")

pages = get("me/accounts", fields="name,id,access_token,instagram_business_account", access_token=user_token)["data"]
if not pages:
    sys.exit("❌ Koi Page nahi mila — token generate karte waqt popup mein Page select kiya tha?")
for i, p in enumerate(pages, 1):
    print(f"{i}. {p['name']}  (IG linked: {'haan' if p.get('instagram_business_account') else 'nahi'})")
page = pages[0] if len(pages) == 1 else pages[int(input("Kaunsa page? number: ")) - 1]

ig = (page.get("instagram_business_account") or {}).get("id")
if not ig:
    sys.exit("❌ Is Page se Instagram professional account linked nahi hai.")

info = get("debug_token", input_token=page["access_token"], access_token=page["access_token"])["data"]
exp = info.get("expires_at", 0)
print(f"\n✅ Page: {page['name']} | Instagram: {get(ig, fields='username', access_token=page['access_token'])['username']}")
print("✅ Page token expiry:", "kabhi nahi (never)" if exp == 0 else datetime.fromtimestamp(exp).strftime("%d %b %Y %H:%M"))
if exp:
    print("⚠️ Token expire hoga — User token ko pehle 'Extend Access Token' se long-lived banao, phir dobara chalao.")

env = ROOT / ".env"
lines = env.read_text().splitlines()
values = {"META_PAGE_ACCESS_TOKEN": page["access_token"], "FACEBOOK_PAGE_ID": page["id"], "INSTAGRAM_USER_ID": ig}
out = []
for line in lines:
    key = line.split("=", 1)[0]
    out.append(f"{key}={values.pop(key)}" if key in values else line)
out += [f"{k}={v}" for k, v in values.items()]
env.write_text("\n".join(out) + "\n")
print("✅ .env mein META_PAGE_ACCESS_TOKEN, FACEBOOK_PAGE_ID, INSTAGRAM_USER_ID save ho gaye.")
