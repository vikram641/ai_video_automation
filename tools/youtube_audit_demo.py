"""YouTube API audit ke liye end-to-end demo (screen record karte hue chalao).

    .venv/bin/python tools/youtube_audit_demo.py path/to/client_secret.json path/to/video.mp4

Dikhata hai: Google OAuth consent → videos.insert (pokopeai channel) → playlists.insert →
playlistItems.insert → video YouTube Studio mein khulta hai. Token save nahi hota.
"""
import sys
import time
import webbrowser

from google_auth_oauthlib.flow import InstalledAppFlow
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload

SCOPES = ["https://www.googleapis.com/auth/youtube"]


def step(n, text):
    print(f"\n[{n}] {text}", flush=True)
    time.sleep(1)


if len(sys.argv) != 3:
    sys.exit(__doc__)
client_secret, video = sys.argv[1], sys.argv[2]

step(1, "Sign in with Google (OAuth 2.0) — consent screen opens in the browser…")
creds = InstalledAppFlow.from_client_secrets_file(client_secret, SCOPES).run_local_server(
    port=0, prompt="consent select_account")
yt = build("youtube", "v3", credentials=creds, cache_discovery=False)

channel = yt.channels().list(part="snippet", mine=True).execute()["items"][0]
step(2, f"Authorized channel: {channel['snippet']['title']} ({channel['id']})")

step(3, "Uploading video with videos.insert …")
req = yt.videos().insert(part="snippet,status", body={
    "snippet": {
        "title": "pokopeai pipeline — API audit demo upload",
        "description": "Demo upload for the YouTube API Services audit.\n\n🤖 AI-generated story",
        "tags": ["pokopeai", "ai story", "demo"],
        "categoryId": "1",
    },
    "status": {"privacyStatus": "private", "selfDeclaredMadeForKids": False, "containsSyntheticMedia": True},
}, media_body=MediaFileUpload(video, mimetype="video/mp4", resumable=True))
resp = None
while resp is None:
    status, resp = req.next_chunk()
    if status:
        print(f"    uploaded {int(status.progress() * 100)}%", flush=True)
vid = resp["id"]
print(f"    ✔ video id: {vid}")

step(4, "Creating playlist with playlists.insert …")
pl = yt.playlists().insert(part="snippet,status", body={
    "snippet": {"title": "pokopeai — API audit demo playlist"},
    "status": {"privacyStatus": "private"},
}).execute()["id"]
print(f"    ✔ playlist id: {pl}")

step(5, "Adding the video to the playlist with playlistItems.insert …")
yt.playlistItems().insert(part="snippet", body={
    "snippet": {"playlistId": pl, "resourceId": {"kind": "youtube#video", "videoId": vid}}}).execute()
print("    ✔ added")

url = f"https://studio.youtube.com/video/{vid}/edit"
step(6, f"Done. Opening the uploaded video in YouTube Studio: {url}")
webbrowser.open(url)
