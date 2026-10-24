"""Minimal Telegram Bot API client. Telegram also acts as free file storage:
we keep file_ids of scene images and clips instead of committing media to git."""
from __future__ import annotations

import html
from pathlib import Path

import requests

from .config import secret

API = "https://api.telegram.org"


def _token() -> str:
    return secret("TELEGRAM_BOT_TOKEN")


def chat_id() -> str:
    return secret("TELEGRAM_CHAT_ID")


def call(method: str, files: dict | None = None, **params):
    r = requests.post(f"{API}/bot{_token()}/{method}", data=params, files=files, timeout=300)
    body = r.json()
    if not body.get("ok"):
        raise RuntimeError(f"Telegram {method} fail: {body.get('description')}")
    return body["result"]


def esc(text: str) -> str:
    return html.escape(text, quote=False)


def _keyboard(buttons: list[list[tuple[str, str]]] | None) -> dict:
    import json

    if not buttons:
        return {}
    return {"reply_markup": json.dumps({"inline_keyboard": [[{"text": t, "callback_data": d} for t, d in row]
                                                            for row in buttons]})}


def send(text: str, reply_to: int | None = None, buttons: list[list[tuple[str, str]]] | None = None) -> dict:
    params = {"chat_id": chat_id(), "text": text[:4096], "parse_mode": "HTML", "disable_web_page_preview": "true"}
    if reply_to:
        params["reply_to_message_id"] = reply_to
    return call("sendMessage", **params, **_keyboard(buttons))


def answer_callback(callback_id: str, text: str) -> None:
    try:  # button purana ho (run ghante baad chala) to Telegram mana kar deta hai — koi baat nahi
        call("answerCallbackQuery", callback_query_id=callback_id, text=text[:200])
    except RuntimeError:
        pass


def send_photo(data: bytes, caption: str) -> dict:
    return call("sendPhoto", files={"photo": ("scene.jpg", data, "image/jpeg")},
                chat_id=chat_id(), caption=caption[:1024], parse_mode="HTML")


def send_photo_id(file_id: str, caption: str) -> dict:
    """Pehle se Telegram par maujood photo (user ki bheji) dobara bhejo."""
    return call("sendPhoto", chat_id=chat_id(), photo=file_id, caption=caption[:1024], parse_mode="HTML")


def send_document(path: Path, caption: str) -> dict:
    with open(path, "rb") as f:
        return call("sendDocument", files={"document": (path.name, f, "text/plain")},
                    chat_id=chat_id(), caption=caption[:1024], parse_mode="HTML")


def send_video(path: Path, caption: str, buttons: list[list[tuple[str, str]]] | None = None) -> dict:
    with open(path, "rb") as f:
        return call("sendVideo", files={"video": (path.name, f, "video/mp4")},
                    chat_id=chat_id(), caption=caption[:1024], parse_mode="HTML", supports_streaming="true",
                    **_keyboard(buttons))


def get_updates(offset: int, drain: bool = True) -> list[dict]:
    """Saare pending updates. Telegram kabhi ek call mein sab nahi deta (2026-10-24: 7 mein se 1 aaya, baaki agle
    run tak atke) → jab tak khaali na aaye, aage ke maango. drain=False = sirf ek baar dekho (peek, kuch confirm nahi)."""
    out: list[dict] = []
    for _ in range(20 if drain else 1):
        batch = call("getUpdates", offset=offset, timeout=0, allowed_updates='["message","callback_query"]')
        batch = [u for u in batch if u["update_id"] >= offset]
        if not batch:
            break
        out += batch
        offset = batch[-1]["update_id"] + 1
    print(f"telegram: {len(out)} update(s)")
    return out


def download(file_id: str, out: Path) -> Path:
    info = call("getFile", file_id=file_id)
    r = requests.get(f"{API}/file/bot{_token()}/{info['file_path']}", timeout=300)
    r.raise_for_status()
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(r.content)
    return out


def largest_photo_id(message: dict) -> str | None:
    photos = message.get("photo") or []
    return photos[-1]["file_id"] if photos else None


def video_file_id(message: dict) -> str | None:
    if message.get("video"):
        return message["video"]["file_id"]
    doc = message.get("document") or {}
    if (doc.get("mime_type") or "").startswith("video/"):
        return doc["file_id"]
    if message.get("animation"):
        return message["animation"]["file_id"]
    return None
