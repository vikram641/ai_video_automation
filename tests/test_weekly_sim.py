"""Weekly Clip Pack mode, offline: approve → Image Pack + Clip Pack → user sends all clips at once (numbers or
AI-recognised) → each day the part goes straight to edit → preview → approval → post.

    .venv/bin/python -m tests.test_weekly_sim
"""
from __future__ import annotations

import os
import tempfile
from pathlib import Path

os.environ.update({"PIPELINE_NO_SHORTS": "1", "TELEGRAM_CHAT_ID": "42", "TELEGRAM_BOT_TOKEN": "x"})

from pipeline import clippack, config, state, tick  # noqa: E402
from pipeline import telegram as tg  # noqa: E402

TMP = Path(tempfile.mkdtemp())
state.STORIES_DIR = TMP / "stories"
state.GLOBAL_PATH = TMP / "state" / "pipeline.json"
from pipeline import instant  # noqa: E402
instant.DIR = TMP / "state" / "instant"  # asli /instant session ko mat chhuo
tick.WORK_DIR = clippack.WORK_DIR = TMP / "work"
config.CFG["story"]["clip_mode"] = "weekly"
config.CFG["publish"].update({"youtube": False, "require_approval": True, "retries_per_run": 2,
                              "retry_wait_seconds": 0})
config.CFG["schedule"].update({"story_time": "10:00", "prepare_time": "09:00", "clip_deadline": "17:00",
                               "publish_time": "19:30"})

sent, inbox, posted = [], [], []
ids = iter(range(1000, 99999))


def fake_send(text, reply_to=None, buttons=None):
    sent.append(text)
    return {"message_id": next(ids)}


def fake_photo(data, caption):
    sent.append(caption)
    return {"message_id": next(ids), "photo": [{"file_id": f"p{len(sent)}"}]}


tg.send = tick.tg.send = fake_send
tg.send_photo = fake_photo
tg.send_photo_id = lambda fid, caption: fake_photo(b"", caption)
tg.send_document = lambda path, caption: sent.append("DOC " + caption) or {"message_id": next(ids)}
tg.send_video = lambda path, caption, buttons=None: sent.append("VIDEO " + caption)
tg.answer_callback = lambda cid, text: None
tg.download = lambda fid, out: out
tg.get_updates = lambda offset: [u for u in inbox if u["update_id"] >= offset]
tick.story_mod.suggest_ideas = lambda cast, done: [{"idea": "idea A", "trend": "t", "characters": []}]
tick.story_mod.write_story = lambda cast, theme, feedback=None: {
    "title": "Week Test", "logline": "x", "locations": {"room": "a room"},
    "parts": [{"part": i, "title": f"P{i}", "hook": "h", "instagram_caption": "c", "youtube_title": "y",
               "youtube_description": "d", "youtube_tags": [], "time_weather": "day",
               "scenes": [{"id": j, "characters": ["Shera"], "location": "room", "image_prompt": "p",
                           "video_prompt": "v", "dialogue": [{"speaker": "Shera", "line": "namaste"}]}
                          for j in (1, 2)]} for i in range(1, 8)]}
tick.images.generate = lambda sc, cast, setting=None, bg_ref=None: b"jpg"
tick.images.ensure_refs = lambda cast: []
tick.video.build_reel = lambda part, total, cast, imgs, clips, wd, out, music=None, edl=None: (
    out.parent.mkdir(parents=True, exist_ok=True), out.write_text(f"part {part['part']} clips={sorted(clips)}"), out)[2]
tick.video.voiced_clips_only = lambda part, clips: False
tick.video.ig_safe = lambda p: p
tick.video.make_thumbnail = lambda img, part, total, out: out
tick.video.preview_copy = lambda p: p
clippack.identify = lambda s, path: (next(int(k) for k in [10] ), 0.9)  # "AI" says the uncaptioned clip is CLIP 10


def _fake_fetch(ref, out):
    if str(ref).startswith("gh:"):
        raise RuntimeError("no gh in tests")
    return tg.download(ref, out)


tick.storage.put = lambda path, tag, name: f"gh:{tag}/{name}"
tick.storage.fetch = _fake_fetch
tick.time = __import__("time")

import pipeline.publish.meta as meta  # noqa: E402

meta.facebook_reel = lambda f, d, thumbnail=None, publish_at=None: posted.append(
    ("fb" if publish_at is None else f"fb@{publish_at}", f.read_text())) or "fb"
meta.instagram_prepare = lambda f, cap, thumb_offset_ms=1500, fallback_url=None: posted.append(
    ("ig-prepared", f.read_text())) or "container1"
meta.instagram_publish = lambda cid, first_comment=None: posted.append(("ig-live", cid)) or "ig"
meta.instagram_reel = lambda f, cap, first_comment=None, fallback_url=None: posted.append(("ig", f.read_text())) or "ig"
meta.facebook_source = lambda url: None


def run_at(ts):
    os.environ["PIPELINE_NOW"] = ts
    tick.tick()


def say(**m):
    inbox.append({"update_id": len(inbox) + 1, **m})


# Day 0 evening: idea → story → approve → packs
run_at("2026-11-01T08:00")
# user taps "✍️ Apna idea dunga" and types an own idea → story uses it
say(callback_query={"id": "c", "data": "idea:own", "message": {"message_id": 1, "chat": {"id": 42}}})
run_at("2026-11-01T08:10")
assert any("Apna idea likh ke bhejo" in x for x in sent)
say(message={"message_id": 2, "chat": {"id": 42}, "text": "Ek chaiwala aur ameer ladki ki Mumbai local love story"})
run_at("2026-11-01T08:30")
assert state.Story(state.load_global()["stories"][0]).data["idea"].startswith("Ek chaiwala")
g = state.load_global()
s = state.Story(g["stories"][0])
say(callback_query={"id": "c2", "data": "story:ok", "message": {"message_id": 1, "chat": {"id": 42}}})
run_at("2026-11-01T08:40")
s = state.Story(g["stories"][0])
assert any(x.startswith("DOC") and "Clip Pack" in x for x in sent), "clip pack not sent"
items = {(i["part"], i["scene"]): i["no"] for i in s.state["image_pack"]["items"] if i["kind"] == "scene"}

# user sends part 1 + part 2 clips at once, in random order; one without caption (AI → CLIP 10 = part 3 clip 1)
for (pt, sc) in [(2, 2), (1, 2), (2, 1), (1, 1)]:
    say(message={"message_id": len(inbox) + 500, "chat": {"id": 42}, "caption": f"{items[(pt, sc)]:02d}",
                 "video": {"file_id": f"v{pt}{sc}"}})
say(message={"message_id": 999, "chat": {"id": 42}, "video": {"file_id": "vnocap"}})
run_at("2026-11-01T08:50")
s = state.Story(g["stories"][0])
rec = s.state["clip_pack"]["received"]
assert rec[str(items[(1, 1)])] == "v11" and rec[str(items[(2, 2)])] == "v22" and rec["10"] == "vnocap", rec

# Part 1 day: no scene messages, straight to preview; posts only after 🚀
run_at("2026-11-01T09:30")
assert any("Saari clips Clip Pack se mil gayi" in x for x in sent)
assert any(x.startswith("VIDEO") for x in sent) and not posted
run_at("2026-11-01T19:30")
assert not posted, "must wait for approval"
say(callback_query={"id": "c3", "data": "post:now", "message": {"message_id": 1, "chat": {"id": 42}}})
run_at("2026-11-01T19:40")
assert [p[0] for p in posted] == ["fb", "ig"] and "clips=[1, 2]" in posted[0][1], posted

# Part 2 day: preview in the morning → ✅ Approve → waits → posts at publish_time (19:30)
run_at("2026-11-02T09:30")
say(callback_query={"id": "c4", "data": "post:approve", "message": {"message_id": 1, "chat": {"id": 42}}})
run_at("2026-11-02T09:40")
run_at("2026-11-02T15:00")
assert len(posted) == 2, "approved part must wait for publish_time"
# 6:47 run: FB Facebook par 19:30 ke liye schedule + IG processing pehle se; abhi kuch live nahi
tick.time.sleep = lambda s: slept.append(s)
slept = []
run_at("2026-11-02T18:47")
from pipeline.config import TZ  # noqa: E402
from datetime import datetime as _dt  # noqa: E402
at730 = int(_dt(2026, 11, 2, 19, 30, tzinfo=TZ).timestamp())
assert [p[0] for p in posted[2:]] == [f"fb@{at730}", "ig-prepared"], posted
assert not state.Story(g["stories"][0]).part_state(2).get("published")
# 7:28 run (cron-job.org): ~2 min ruk ke theek 7:30 par IG publish; FB dobara upload nahi
run_at("2026-11-02T19:28")
ps2 = state.Story(g["stories"][0]).part_state(2)
assert ps2["published"] and posted[-1] == ("ig-live", "container1") and len(posted) == 5, posted
assert slept and abs(slept[0] - 120) < 1, slept
tick.time.sleep = __import__("time").sleep

# Instagram flaky: fails all of one run → part still "published" (FB ok), IG retried next run until it works
import time as _t  # noqa: E402
_t.sleep = lambda s: None
real_ig = meta.instagram_reel
ig_fail = {"left": 2}


def flaky_ig(*a, **k):
    if ig_fail["left"] > 0:
        ig_fail["left"] -= 1
        raise RuntimeError("ProcessingFailedError")
    return real_ig(*a, **k)


meta.instagram_reel = flaky_ig
before = len(posted)
say(callback_query={"id": "c5", "data": "post:now", "message": {"message_id": 1, "chat": {"id": 42}}})
# Part 3 day: only clip 1 known (AI) → bot asks for the missing one
run_at("2026-11-03T09:30")
assert any("Baaki chahiye" in x and f"CLIP {items[(3, 2)]:02d}" in x for x in sent), sent[-2:]
# missing CLIP arrives → preview → post: FB ok, IG fails in this run → part published, IG pending
say(message={"message_id": 4000, "chat": {"id": 42}, "caption": f"{items[(3, 2)]:02d}", "video": {"file_id": "v32"}})
run_at("2026-11-03T10:00")
say(callback_query={"id": "c6", "data": "post:now", "message": {"message_id": 1, "chat": {"id": 42}}})
run_at("2026-11-03T10:10")
ps3 = state.Story(g["stories"][0]).part_state(3)
assert ps3["published"] and "facebook" in ps3["posts"] and "instagram" not in ps3["posts"], ps3.get("posts")
assert any("instagram fail" in x for x in sent)
run_at("2026-11-03T11:10")  # next run: IG retried and posted
ps3 = state.Story(g["stories"][0]).part_state(3)
assert "instagram" in ps3["posts"] and any("instagram</b> par post ho gaya" in x for x in sent), ps3.get("posts")
print("✅ weekly simulation passed —", len(sent), "messages,", len(posted), "posts")
