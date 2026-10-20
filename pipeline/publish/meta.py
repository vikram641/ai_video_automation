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


def instagram_reel(video: Path, caption: str, first_comment: str | None = None) -> str:
    token = secret("META_PAGE_ACCESS_TOKEN")
    ig_user = secret("INSTAGRAM_USER_ID")
    container = _check(requests.post(_graph(f"{ig_user}/media"), data={
        "media_type": "REELS",
        "upload_type": "resumable",
        "caption": caption,
        "share_to_feed": "true",
        "access_token": token,
    }, timeout=60))
    cid = container["id"]
    upload_url = container.get("uri") or (
        f"https://rupload.facebook.com/ig-api-upload/{CFG['publish']['graph_api_version']}/{cid}")
    _upload_bytes(upload_url, token, video)

    for _ in range(60):  # up to ~10 min of processing
        status = _check(requests.get(_graph(cid), params={"fields": "status_code,status", "access_token": token}, timeout=30))
        if status.get("status_code") == "FINISHED":
            break
        if status.get("status_code") == "ERROR":
            raise RuntimeError(f"Instagram processing error: {status.get('status')}")
        time.sleep(10)
    else:
        raise RuntimeError("Instagram processing timeout")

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


def facebook_reel(video: Path, description: str) -> str:
    token = secret("META_PAGE_ACCESS_TOKEN")
    page = secret("FACEBOOK_PAGE_ID")
    start = _check(requests.post(_graph(f"{page}/video_reels"),
                                 data={"upload_phase": "start", "access_token": token}, timeout=60))
    video_id = start["video_id"]
    _upload_bytes(start["upload_url"], token, video)
    _check(requests.post(_graph(f"{page}/video_reels"), data={
        "upload_phase": "finish",
        "video_id": video_id,
        "video_state": "PUBLISHED",
        "description": description,
        "access_token": token,
    }, timeout=60))
    return f"https://www.facebook.com/reel/{video_id}"
