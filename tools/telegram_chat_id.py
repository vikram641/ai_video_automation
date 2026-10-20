"""TELEGRAM_CHAT_ID nikalta hai. Token .env se lega, nahi mila to poochega.

    .venv/bin/python tools/telegram_chat_id.py
"""
import sys
from pathlib import Path

import requests

env = Path(__file__).resolve().parent.parent / ".env"
token = ""
if env.exists():
    for line in env.read_text().splitlines():
        if line.startswith("TELEGRAM_BOT_TOKEN="):
            token = line.split("=", 1)[1].strip()
if not token:
    token = input("Bot token paste karo (BotFather wala) aur Enter dabao: ").strip()

api = f"https://api.telegram.org/bot{token}"
me = requests.get(f"{api}/getMe", timeout=30).json()
if not me.get("ok"):
    sys.exit("❌ Token galat hai — BotFather se dobara copy karo (poora, ':' ke saath).")
print(f"✅ Token sahi hai. Ye bot hai: @{me['result']['username']}  ({me['result']['first_name']})")

hook = requests.get(f"{api}/getWebhookInfo", timeout=30).json()["result"].get("url")
if hook:
    requests.get(f"{api}/deleteWebhook", timeout=30)
    print("ℹ️ Is bot par webhook laga tha, hata diya. Bot ko /start dobara bhejo aur script phir chalao.")
    sys.exit()

updates = requests.get(f"{api}/getUpdates", timeout=30).json()["result"]
chats = {u["message"]["chat"]["id"]: u["message"]["chat"].get("first_name", "") for u in updates if "message" in u}
if not chats:
    print(f"\n⚠️ @{me['result']['username']} ko abhi tak koi message nahi mila.")
    print(f"   Telegram mein ye link kholo:  https://t.me/{me['result']['username']}")
    print("   → START dabao (ya 'hi' likh ke bhejo) → phir ye script dobara chalao.")
    sys.exit()

for cid, name in chats.items():
    print(f"\nTELEGRAM_CHAT_ID={cid}   ({name})")
if env.exists():
    text = env.read_text()
    if "TELEGRAM_CHAT_ID=\n" in text and len(chats) == 1:
        env.write_text(text.replace("TELEGRAM_CHAT_ID=\n", f"TELEGRAM_CHAT_ID={next(iter(chats))}\n"))
        print("✅ .env mein TELEGRAM_CHAT_ID save ho gaya.")
