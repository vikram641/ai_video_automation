import os
import time
import tempfile
import subprocess
import sys
from pathlib import Path
import requests

token = os.environ["TELEGRAM_BOT_TOKEN"]
chat = os.environ["TELEGRAM_CHAT_ID"]
if not token or not chat:
    raise SystemExit("Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID secrets")
base = f"https://api.telegram.org/bot{token}/"

def call(method, **kwargs):
    try:
        r = requests.post(base + method, timeout=40, **kwargs)
        data = r.json()
        if not data.get("ok"):
            raise RuntimeError(f"Telegram {method} failed: {r.status_code}")
        return data["result"]
    except requests.RequestException:
        raise RuntimeError(f"Telegram {method} network failure") from None

def say(message):
    call("sendMessage", data={"chat_id": chat, "text": message})

def main():
    say("PuzzArt test ready. Send a photo with caption /puzzart now (within 5 minutes).")
    deadline = time.monotonic() + 300
    offset = None
    photo = None
    while time.monotonic() < deadline and not photo:
        data = {"timeout": 15, "allowed_updates": '["message"]'}
        if offset is not None:
            data["offset"] = offset
        for update in call("getUpdates", data=data):
            offset = update["update_id"] + 1
            msg = update.get("message", {})
            if str(msg.get("chat", {}).get("id")) != chat:
                continue
            if msg.get("photo") and msg.get("caption", "").strip() == "/puzzart" and msg.get("date", 0) >= time.time() - 300:
                photo = msg["photo"][-1]["file_id"]
                break
    if not photo:
        say("PuzzArt test timed out. Rerun the workflow.")
        raise SystemExit("No photo received")
    call("getUpdates", data={"offset": offset, "timeout": 0})
    path = call("getFile", data={"file_id": photo})["file_path"]
    try:
        r = requests.get(f"https://api.telegram.org/file/bot{token}/{path}", timeout=30)
        r.raise_for_status()
    except requests.RequestException:
        raise RuntimeError("Telegram photo download failed") from None
    with tempfile.TemporaryDirectory() as tmp:
        source = Path(tmp) / "input.jpg"
        source.write_bytes(r.content)
        success = 0
        for provider in ("gemini", "cloudflare"):
            output = Path(tmp) / f"{provider}.png"
            say(f"Testing {provider} anime filter...")
            try:
                p = subprocess.run([sys.executable, "-m", "experiments.puzzart_image_test", str(source), "--provider", provider, "--style", "anime", "--output", str(output)], capture_output=True, text=True, timeout=360)
                if p.returncode or not output.exists():
                    error = p.stderr.lower()
                    reason = next((x for x in ("429", "403", "404", "503", "400", "billing", "quota") if x in error), "generation failed")
                    say(f"{provider}: {reason}. No image generated.")
                    continue
                with output.open("rb") as f:
                    call("sendDocument", data={"chat_id": chat, "caption": f"{provider} anime output (original file)"}, files={"document": f})
                success += 1
            except subprocess.TimeoutExpired:
                say(f"{provider}: timed out")
        say(f"PuzzArt test finished: {success}/2 providers succeeded.")
        if success != 2:
            raise SystemExit("One or more providers failed")

if __name__ == "__main__":
    main()
