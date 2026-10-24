"""Instagram Reels + Facebook Reels via the official Graph API (binary upload, no public URL needed)."""
from __future__ import annotations

import time
from pathlib import Path

import requests

from ..config import CFG, secret


def _graph(path: str) -> str:
    return f"https://graph.facebook.com/{CFG['publish']['graph_api_version']}/{path}"


def _check(r: requests.Response) -> dict:
    body = r.json()
    if r.status_code >= 400 or "error" in body:
        raise RuntimeError(f"Meta API error: {body.get('error', body)}")
    return body


def _upload_bytes(url: str, token: str, video: Path) -> None:
    data = video.read_bytes()
    _check(requests.post(url, headers={
        "Authorization": f"OAuth {token}",
        "offset": "0",
        "file_size": str(len(data)),
    }, data=data, timeout=600))


def instagram_reel(video: Path, caption: str, first_comment: str | None = None, thumb_offset_ms: int = 1500,
                   fallback_url: str | None = None) -> str:
    """Upload + process + turant publish."""
    cid = instagram_prepare(video, caption, thumb_offset_ms, fallback_url)
    return instagram_publish(cid, first_comment)


def instagram_prepare(video: Path, caption: str, thumb_offset_ms: int = 1500, fallback_url: str | None = None) -> str:
    """Upload + Instagram processing poora (FINISHED) — publish nahi. Returns container id (24 ghante valid).
    Binary (resumable) upload; agar Instagram use process na kare to fallback_url (jaise FB reel ka source)."""
    token = secret("META_PAGE_ACCESS_TOKEN")
    ig_user = secret("INSTAGRAM_USER_ID")
    base = {"media_type": "REELS", "caption": caption, "share_to_feed": "true",
            "thumb_offset": str(thumb_offset_ms), "access_token": token}
    try:
        container = _check(requests.post(_graph(f"{ig_user}/media"), data={**base, "upload_type": "resumable"}, timeout=60))
        cid = container["id"]
        upload_url = container.get("uri") or (
            f"https://rupload.facebook.com/ig-api-upload/{CFG['publish']['graph_api_version']}/{cid}")
        _upload_bytes(upload_url, token, video)
    except RuntimeError:
        if not fallback_url:
            raise
        cid = _check(requests.post(_graph(f"{ig_user}/media"), data={**base, "video_url": fallback_url}, timeout=60))["id"]

    def wait(cid: str) -> None:
        for _ in range(60):  # up to ~10 min of processing
            status = _check(requests.get(_graph(cid), params={"fields": "status_code,status", "access_token": token},
                                         timeout=30))
            if status.get("status_code") == "FINISHED":
                return
            if status.get("status_code") == "ERROR":
                raise RuntimeError(f"Instagram processing error: {status.get('status')}")
            time.sleep(10)
        raise RuntimeError("Instagram processing timeout")

    try:
        wait(cid)
    except RuntimeError:
        # Upload ho gaya par IG ne process nahi kiya (2207076 — 2026-10-23/24 baar baar) → FB reel ke video URL se
        # naya container; pehle fallback sirf upload fail par chalta tha
        if not fallback_url:
            raise
        cid = _check(requests.post(_graph(f"{ig_user}/media"), data={**base, "video_url": fallback_url}, timeout=60))["id"]
        wait(cid)
    return cid


def instagram_publish(cid: str, first_comment: str | None = None) -> str:
    """Pehle se processed container ko live karo (2–3 sec) → permalink."""
    token = secret("META_PAGE_ACCESS_TOKEN")
    ig_user = secret("INSTAGRAM_USER_ID")
    media_id = _check(requests.post(_graph(f"{ig_user}/media_publish"),
                                    data={"creation_id": cid, "access_token": token}, timeout=60))["id"]
    if first_comment:
        try:
            _check(requests.post(_graph(f"{media_id}/comments"),
                                 data={"message": first_comment, "access_token": token}, timeout=30))
        except RuntimeError:
            pass  # comment fail hone se post fail nahi maana jayega
    link = _check(requests.get(_graph(media_id), params={"fields": "permalink", "access_token": token}, timeout=30))
    return link.get("permalink", media_id)


def facebook_source(reel_url: str) -> str | None:
    """Published FB reel ka public video URL (Instagram fallback ke liye)."""
    vid = reel_url.rstrip("/").split("/")[-1]
    for _ in range(18):  # FB abhi-abhi upload hua ho to processing ke baad hi source milta hai (~3 min tak ruko)
        try:
            body = _check(requests.get(_graph(vid), params={"fields": "source", "access_token": secret("META_PAGE_ACCESS_TOKEN")},
                                       timeout=30))
            if body.get("source"):
                return body["source"]
        except RuntimeError:
            pass
        time.sleep(10)
    return None


def facebook_reel(video: Path, description: str, thumbnail: Path | None = None, publish_at: int | None = None) -> str:
    """publish_at (unix time, ≥10 min aage) → Facebook khud us waqt post karta hai (SCHEDULED); warna turant."""
    token = secret("META_PAGE_ACCESS_TOKEN")
    page = secret("FACEBOOK_PAGE_ID")
    start = _check(requests.post(_graph(f"{page}/video_reels"),
                                 data={"upload_phase": "start", "access_token": token}, timeout=60))
    video_id = start["video_id"]
    _upload_bytes(start["upload_url"], token, video)
    _check(requests.post(_graph(f"{page}/video_reels"), data={
        "upload_phase": "finish",
        "video_id": video_id,
        "description": description,
        **({"video_state": "SCHEDULED", "scheduled_publish_time": str(int(publish_at))} if publish_at
           else {"video_state": "PUBLISHED"}),
        "access_token": token,
    }, timeout=60))
    if thumbnail and thumbnail.exists():
        try:  # custom cover; fail ho to reel phir bhi post hai
            with open(thumbnail, "rb") as f:
                _check(requests.post(_graph(f"{video_id}/thumbnails"), files={"source": (thumbnail.name, f, "image/jpeg")},
                                     data={"is_preferred": "true", "access_token": token}, timeout=60))
        except RuntimeError:
            pass
    return f"https://www.facebook.com/reel/{video_id}"


def delete_video(reel_url: str) -> None:
    """Scheduled (abhi live nahi) FB reel hatao — jaise caption badal gaya."""
    vid = reel_url.rstrip("/").split("/")[-1]
    _check(requests.delete(_graph(vid), params={"access_token": secret("META_PAGE_ACCESS_TOKEN")}, timeout=30))
