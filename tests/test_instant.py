"""/instant flow offline: clips sequence mein → /done → jodna (duplicate ek baar) → preview → post; cancel; Clip Pack
intake /instant wali videos ko na chhue.

    .venv/bin/python -m tests.test_instant
"""
import shutil
import subprocess
import tempfile
import time
from pathlib import Path

from pipeline import instant, qa, storage, video
from pipeline import telegram as tg
from pipeline.config import CFG
from pipeline.publish import meta

T = Path(tempfile.mkdtemp())
instant.DIR = T / "state"
instant.WORK_DIR = T / "work"
CFG["instant"] = {"delay_minutes": 0, "min_cancel_minutes": 0, "transition_seconds": 0.3}
CFG["publish"].update({"retries_per_run": 2, "retry_wait_seconds": 0, "facebook": True, "instagram": True})

SRC = {}
for name, vf in (("a", "null"), ("b", "hue=h=120,negate")):
    p = T / f"{name}.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc2=size=540x960:rate=30:duration=4",
                    "-f", "lavfi", "-i", "sine=frequency=330:duration=4", "-vf", vf, "-c:v", "libx264",
                    "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", str(p)], check=True)
    SRC[name] = p

sent, videos, posts = [], [], []
tg.send = lambda text, reply_to=None, buttons=None: sent.append(text) or {"message_id": len(sent)}
tg.send_video = lambda path, caption, buttons=None: videos.append((path, caption, buttons)) or {}
tg.answer_callback = lambda cid, text: None
tg.get_updates = lambda offset: []
tg.chat_id = lambda: "1"
tg.download = lambda fid, out: (out.parent.mkdir(parents=True, exist_ok=True), shutil.copy(SRC[fid], out))[1] and out
storage.put = lambda path, tag, name: f"gh:{tag}/{name}"
storage.fetch = lambda ref, out: out
instant.caption_for = lambda final: "Test caption\n\n#pokopeai"
ig_calls = {"n": 0}


def flaky_ig(video_path, caption, first_comment=None, thumb_offset_ms=1500, fallback_url=None):
    ig_calls["n"] += 1
    if ig_calls["n"] == 1:
        raise RuntimeError("Instagram processing error: 2207076")
    posts.append(("instagram", video_path))
    return "https://instagram.com/reel/test"


meta.facebook_reel = lambda path, caption, thumbnail=None: posts.append(("facebook", path)) or "https://fb.com/reel/test"
meta.instagram_reel = flaky_ig
meta.facebook_source = lambda url: None


def msg(mid, text=None, vid=None):
    m = {"message_id": mid, "date": int(time.time()), "chat": {"id": 1}}
    if text:
        m["text"] = text
    if vid:
        m["video"] = {"file_id": vid, "file_unique_id": f"u{mid}", "file_size": 1000}
    return m


# Clip Pack intake must skip videos inside an /instant session
ups = [{"update_id": i, "message": m} for i, m in enumerate(
    [msg(1, "/instant"), msg(2, vid="a"), msg(3, vid="b"), msg(4, "/done"), msg(5, vid="a")])]
assert instant.instant_update_ids(ups) == {1, 2}, instant.instant_update_ids(ups)

assert instant.handle_message(msg(10, "/instant"))
for mid, v in ((11, "a"), (12, "b"), (13, "a")):  # 13 = same clip again → used once
    assert instant.handle_message(msg(mid, vid=v))
assert "Clip 3" in sent[-1]
assert instant.handle_message(msg(14, "/done"))
assert not instant.handle_message(msg(15, "hello"))  # normal message goes to the story flow
(jid,) = instant.jobs()
instant.run_all()
rs = instant.run_side(jid)
assert rs["status"] == "posted", rs
assert rs["clips_used"] == 2 and rs["dups"], rs
assert [p for p, _ in posts] == ["facebook", "instagram"] and rs["attempts"]["instagram"] == 2, (posts, rs)
final = instant.WORK_DIR / "instant" / jid / "final.mp4"
v, a = qa._stream_duration(final, "v"), qa._stream_duration(final, "a")
assert abs(v - 7.7) < 0.3 and abs(v - a) < 0.3, (v, a)
w = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                    "-of", "csv=p=0", str(final)], capture_output=True, text=True).stdout.strip()
assert w == "1080,1920", w
assert videos and videos[0][2][0][0][1] == f"instant:cancel:{jid}", videos
assert any("post ho gaya" in x for x in sent)
instant.run_all()  # idempotent: posted job dobara post nahi hota
assert len(posts) == 2

# cancel button before the runner posts
posts.clear()
time.sleep(1.1)  # naya job id (second resolution)
instant.handle_message(msg(20, "/instant"))
instant.handle_message(msg(21, vid="b"))
instant.handle_message(msg(22, "/done"))
jid2 = instant.jobs()[-1]
assert jid2 != jid
assert instant.handle_button({"id": "x", "data": f"instant:cancel:{jid2}", "message": {"chat": {"id": 1}}})
instant.run_all()
assert instant.run_side(jid2)["status"] == "cancelled" and not posts

# /cancel while collecting
instant.handle_message(msg(30, "/instant"))
instant.handle_message(msg(31, vid="a"))
assert instant.handle_message(msg(32, "/cancel")) and not instant.session()["collecting"]
print(f"✅ instant test passed — {len(sent)} messages, 1-clip dedupe, FB+IG (IG retry), cancel button, /cancel")
