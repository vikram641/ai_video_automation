"""YouTube Shorts upload + one playlist per story."""
from __future__ import annotations

from pathlib import Path

from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload

from ..config import CFG, secret

SCOPES = ["https://www.googleapis.com/auth/youtube"]


def _client():
    creds = Credentials(
        token=None,
        refresh_token=secret("YOUTUBE_REFRESH_TOKEN"),
        client_id=secret("YOUTUBE_CLIENT_ID"),
        client_secret=secret("YOUTUBE_CLIENT_SECRET"),
        token_uri="https://oauth2.googleapis.com/token",
        scopes=SCOPES,
    )
    return build("youtube", "v3", credentials=creds, cache_discovery=False)


def ensure_playlist(title: str, existing_id: str | None) -> str:
    if existing_id:
        return existing_id
    yt = _client()
    resp = yt.playlists().insert(part="snippet,status", body={
        "snippet": {"title": title[:150], "description": f"{CFG['page_name']} — saare parts order mein"},
        "status": {"privacyStatus": CFG["publish"]["youtube_privacy"]},
    }).execute()
    return resp["id"]


def upload_short(video: Path, title: str, description: str, tags: list[str], playlist_id: str | None) -> str:
    yt = _client()
    body = {
        "snippet": {
            "title": title[:100],
            "description": description[:4900],
            "tags": tags[:15],
            "categoryId": "1",  # Film & Animation
            "defaultLanguage": "hi",
        },
        "status": {
            "privacyStatus": CFG["publish"]["youtube_privacy"],
            "selfDeclaredMadeForKids": False,
            "containsSyntheticMedia": True,  # AI content label
        },
    }
    media = MediaFileUpload(str(video), mimetype="video/mp4", resumable=True)
    req = yt.videos().insert(part="snippet,status", body=body, media_body=media)
    resp = None
    while resp is None:
        _, resp = req.next_chunk()
    vid = resp["id"]
    if playlist_id:
        yt.playlistItems().insert(part="snippet", body={
            "snippet": {"playlistId": playlist_id, "resourceId": {"kind": "youtube#video", "videoId": vid}},
        }).execute()
    return f"https://youtube.com/shorts/{vid}"
