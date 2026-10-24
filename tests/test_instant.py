"""/instant flow offline: clips sequence mein → /done → jodna (duplicate ek baar) → preview → title + Approve → post;
cancel; approval ka wait; Clip Pack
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
CFG["instant"] = {"delay_minutes": 0, "min_cancel_minutes": 0, "transition_seconds": 0.3, "approval_wait_minutes": 0}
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
tg.send_video = lambda path, caption, buttons=None: videos.append((path, caption, buttons)) or {"message_id": 900 + len(videos)}
tg.answer_callback = lambda cid, text: None
PENDING = []  # updates the runner can peek at
tg.get_updates = lambda offset, drain=True: list(PENDING)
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
assert not any("Clip" in x for x in sent[1:]), sent  # har clip par message nahi
assert instant.handle_message(msg(14, "/done"))
assert not instant.handle_message(msg(15, "hello"))  # normal message goes to the story flow
(jid,) = instant.jobs()
instant.run_all()  # approve abhi nahi → preview + awaiting_approval, post nahi
rs = instant.run_side(jid)
assert rs["status"] == "awaiting_approval" and not posts, rs
assert videos[0][2][0][0][1] == f"instant:approve:{jid}" and videos[0][2][0][1][1] == f"instant:cancel:{jid}"
assert "Title" in videos[0][1]
# title = preview ka reply (tick ke through), phir Approve button
title_msg = msg(16, "Karva Chauth Special 🌙")
title_msg["reply_to_message"] = {"message_id": rs["preview_msg"], "caption": "⚡ Instant video — preview"}
assert instant.handle_message(title_msg)
assert instant.handle_button({"id": "y", "data": f"instant:approve:{jid}", "message": {"chat": {"id": 1}}})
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
assert rs["caption"].startswith("Karva Chauth Special 🌙"), rs["caption"]
assert len(videos) == 1  # preview dobara nahi aaya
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

# Approve jaldi aaya (due 15 min door) → FB scheduled + IG pehle se ready; due par sirf publish
posts.clear()
staged_calls = []
meta.facebook_reel = lambda path, caption, thumbnail=None, publish_at=None: staged_calls.append(("fb", publish_at)) or "https://fb.com/reel/s1"
meta.instagram_prepare = lambda path, caption, thumb_offset_ms=1500, fallback_url=None: staged_calls.append(("igp", caption)) or "c1"
meta.instagram_publish = lambda cid, first_comment=None: staged_calls.append(("igl", cid)) or "https://instagram.com/reel/s1"
CFG["instant"]["delay_minutes"] = 15
time.sleep(1.1)
instant.handle_message(msg(50, "/instant"))
instant.handle_message(msg(51, vid="a"))
instant.handle_message(msg(52, "/done"))
jid4 = instant.jobs()[-1]
PENDING.append({"update_id": 2, "callback_query": {"id": "w", "data": f"instant:approve:{jid4}", "message": {"chat": {"id": 1}}}})
_real_sleep, _real_time = time.sleep, time.time
clock = {"t": _real_time()}
time.time = lambda: clock["t"]
time.sleep = lambda sec: clock.__setitem__("t", clock["t"] + sec)
instant.run_all()
time.sleep, time.time = _real_sleep, _real_time
r4 = instant.run_side(jid4)
assert r4["status"] == "posted", r4
assert [c[0] for c in staged_calls] == ["fb", "igp", "igl"] and staged_calls[0][1], staged_calls
PENDING.clear()
CFG["instant"]["delay_minutes"] = 0
meta.facebook_reel = lambda path, caption, thumbnail=None, publish_at=None: posts.append(("facebook", path)) or "https://fb.com/reel/test"
meta.instagram_reel = flaky_ig

# runner chalte waqt Telegram par Approve (peek se pakda) → turant post
posts.clear()
time.sleep(1.1)
instant.handle_message(msg(40, "/instant"))
instant.handle_message(msg(41, vid="b"))
instant.handle_message(msg(42, "/done"))
jid3 = instant.jobs()[-1]
PENDING.append({"update_id": 1, "callback_query": {"id": "z", "data": f"instant:approve:{jid3}", "message": {"chat": {"id": 1}}}})
instant.run_all()
assert instant.run_side(jid3)["status"] == "posted" and len(posts) == 2, instant.run_side(jid3)
PENDING.clear()

# /cancel while collecting
instant.handle_message(msg(30, "/instant"))
instant.handle_message(msg(31, vid="a"))
assert instant.handle_message(msg(32, "/cancel")) and not instant.session()["collecting"]
print(f"✅ instant test passed — {len(sent)} messages: no per-clip spam, dedupe, title + Approve, wait for approval, "
      "live Approve, FB+IG (IG retry), cancel button, /cancel")
