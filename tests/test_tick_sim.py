"""Offline simulation of a full story cycle: every external call (Gemini, images, Telegram,
ffmpeg, publishing) is faked, and the clock is moved through the day with PIPELINE_NOW.

    .venv/bin/python -m tests.test_tick_sim
"""
from __future__ import annotations

import os
import shutil
import tempfile
from pathlib import Path

os.environ.update({"PIPELINE_NO_SHORTS": "1", "TELEGRAM_CHAT_ID": "42", "TELEGRAM_BOT_TOKEN": "x"})

from pipeline import config, state, tick  # noqa: E402
from pipeline import telegram as tg  # noqa: E402

TMP = Path(tempfile.mkdtemp())
state.STORIES_DIR = TMP / "stories"
state.GLOBAL_PATH = TMP / "state" / "pipeline.json"
from pipeline import instant  # noqa: E402
instant.DIR = TMP / "state" / "instant"  # asli /instant session ko mat chhuo
tick.WORK_DIR = TMP / "work"
config.CFG["publish"]["youtube"] = True  # audit ke baad wala path test karo
config.CFG["publish"]["require_approval"] = False
config.CFG["story"]["clip_mode"] = "daily"  # ye simulation roz wala mode test karta hai (weekly alag neeche)
# test apna fixed schedule use karta hai — config.yaml ke time badalne se test nahi tootna chahiye
config.CFG["schedule"].update({"story_time": "10:00", "prepare_time": "09:00",
                               "clip_deadline": "17:00", "publish_time": "19:00"})

sent: list[str] = []
inbox: list[dict] = []
posted: list[tuple] = []
msg_id = iter(range(1000, 99999))
update_id = iter(range(1, 99999))


def fake_story(cast, theme, feedback=None):
    return {"title": f"Test Kahani {theme or ''}", "logline": "x", "parts": [
        {"part": i, "title": f"P{i}", "hook": "h", "instagram_caption": f"cap {i}",
         "youtube_title": f"yt {i}", "youtube_description": "d", "youtube_tags": ["a"],
         "scenes": [{"id": j, "characters": ["Shera"], "image_prompt": "p", "video_prompt": "v",
                     "dialogue": [{"speaker": "Shera", "line": "namaste"}]} for j in (1, 2, 3)]}
        for i in range(1, 8)]}


def fake_send(text, reply_to=None, buttons=None):
    sent.append(text)
    return {"message_id": next(msg_id)}


def fake_photo(data, caption):
    sent.append(caption)
    return {"message_id": next(msg_id), "photo": [{"file_id": f"photo{len(sent)}"}]}


def fake_build(part, total, cast, imgs, clips, workdir, out, music=None, edl=None):
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(f"reel part {part['part']} clips={sorted(clips)}")
    return out


tick.story_mod.write_story = fake_story
tick.story_mod.suggest_ideas = lambda cast, done: [{"idea": x, "trend": "t", "characters": [{"name": "Shera", "new": False}]} for x in ("idea A", "idea B", "idea C")]
tick.images.generate = lambda sc, cast, setting=None, bg_ref=None: b"jpg"
tick.story_mod.add_locations = lambda data: data.update(locations={"x": "y"}) or data
tick.images.ensure_refs = lambda cast: []
tick.video.build_reel = fake_build
tick.video.voiced_clips_only = lambda part, clips: False
tick.video.ig_safe = lambda p: p
tick.video.make_thumbnail = lambda img, part, total, out: out
tg.send = tick.tg.send = fake_send
tg.send_photo = fake_photo
tg.send_video = lambda path, caption, buttons=None: sent.append("VIDEO " + caption)
tg.answer_callback = lambda cid, text: None
tg.send_document = lambda path, caption: sent.append('DOC ' + caption) or {'message_id': next(msg_id)}
tg.send_photo_id = lambda fid, caption: fake_photo(b'', caption)
tg.download = lambda fid, out: out
tg.get_updates = lambda offset: [u for u in inbox if u["update_id"] >= offset]


def _fake_fetch(ref, out):
    if str(ref).startswith("gh:"):
        raise RuntimeError("no gh in tests")
    return tg.download(ref, out)


tick.storage.put = lambda path, tag, name: f"gh:{tag}/{name}"
tick.storage.fetch = _fake_fetch
tick.time = __import__("time")

import pipeline.publish.meta as meta  # noqa: E402
import pipeline.publish.youtube as yt  # noqa: E402

meta.instagram_reel = lambda f, cap, first_comment=None, fallback_url=None: posted.append(("ig", f.read_text())) or "ig-link"
meta.facebook_reel = lambda f, d, thumbnail=None: posted.append(("fb", f.read_text())) or "fb-link"
meta.facebook_source = lambda url: None
yt.ensure_playlist = lambda title, existing: existing or "PL1"
yt.upload_short = lambda f, t, d, tags, pl: posted.append(("yt", f.read_text())) or "yt-link"


def run_at(ts: str) -> None:
    os.environ["PIPELINE_NOW"] = ts
    tick.tick()


def user_says(text: str = "", video: str | None = None, reply_to: int | None = None) -> None:
    m = {"message_id": next(msg_id), "chat": {"id": 42}, "text": text}
    if video:
        m = {**m, "video": {"file_id": video}, "caption": text}
        del m["text"]
    if reply_to:
        m["reply_to_message"] = {"message_id": reply_to}
    inbox.append({"update_id": next(update_id), "message": m})


def scene_msg_ids(g) -> list[int]:
    s = state.story_for(g, config.today())
    ps = s.part_state(s.part_number_on(config.today()))
    first = {}
    for k, sid in ps["scene_msgs"].items():   # har scene ke 2 messages (image + prompt) — pehla lo
        first.setdefault(sid, int(k))
    return [first[sid] for sid in sorted(first)]


# Day 1, 08:00 — first run ever: bot asks for an idea, no story yet
run_at("2026-10-21T08:00")
g = state.load_global()
assert not g["stories"] and g["idea_request"]["ideas"] == ["idea A", "idea B", "idea C"], g
assert any("Agli story ka idea" in x for x in sent[-5:]) and sent[-2].startswith("<b>3.</b>")
assert "pasand nahi" in sent[-1]
run_at("2026-10-21T08:15")
assert not state.load_global()["stories"], "still waiting for the answer"

# User taps the "✅ Ye wala" button under idea 2 → story written with that idea, starting today
inbox.append({"update_id": next(update_id), "callback_query": {"id": "cb1", "data": "idea:2",
              "message": {"message_id": 1, "chat": {"id": 42}}}})
run_at("2026-10-21T08:30")
g = state.load_global()
assert len(g["stories"]) == 1 and g["stories"][0].startswith("2026-10-21_"), g
assert "idea_request" not in g and state.Story(g["stories"][0]).data["idea"] == "idea B"
assert not posted

# 09:30 — story auto-approved → Image Pack file sent, then today's clips
run_at("2026-10-21T09:30")
assert any(x.startswith("DOC") and "Image Pack" in x for x in sent), "image pack not sent"
pack = state.Story(state.load_global()["stories"][0]).state["image_pack"]
p2c1 = next(i["no"] for i in pack["items"] if i["kind"] == "scene" and i["part"] == 2 and i["scene"] == 1)
# user sends Part 2 · Clip 1 image with its number as caption
inbox.append({"update_id": next(update_id), "message": {"message_id": next(msg_id), "chat": {"id": 42},
              "caption": str(p2c1), "photo": [{"file_id": "USERIMG"}]}})
ids = scene_msg_ids(state.load_global())
assert len(ids) == 3, ids

# User sends clips for scene 2 (reply) and scene 1 (caption number) — scene 3 missing
user_says(video="clipB", reply_to=ids[1])
user_says(text="1", video="clipA")
run_at("2026-10-21T11:30")
assert not any(x.startswith("VIDEO") for x in sent), "clip missing → no reel yet"

# 17:30 deadline, scene 3 missing → NOT posted, whole story shifts by one day
run_at("2026-10-21T17:30")
g = state.load_global()
s = state.Story(g["stories"][0])
assert s.start.isoformat() == "2026-10-22" and any("Aaj post nahi hoga" in x for x in sent)
run_at("2026-10-21T19:30")
assert not posted

# Late clip for scene 3 (no reply) still lands on the postponed part 1
user_says(text="3", video="clipC")   # caption number zaroori
run_at("2026-10-21T20:30")
s = state.Story(g["stories"][0])
assert sorted(s.part_state(1)["clips"]) == ["1", "2", "3"], s.part_state(1)

# Day 2: reminder, no new scenes, reel built with all 3 clips, posted at 19:30 (fresh machine)
n_scenes_before = sum(1 for x in sent if x.startswith("<b>Scene"))
run_at("2026-10-22T09:30")
assert any("aaj post hoga" in x for x in sent)
assert sum(1 for x in sent if x.startswith("<b>Scene")) == n_scenes_before, "scenes must not be resent"
assert any(x.startswith("VIDEO") and "saari clips" in x for x in sent)
shutil.rmtree(TMP / "work")
run_at("2026-10-22T19:30")
assert [p[0] for p in posted] == ["fb", "ig", "yt"] and "clips=[1, 2, 3]" in posted[0][1], posted
run_at("2026-10-22T20:30")
assert len(posted) == 3, "no double posting"

# Day 3: /skip → part 2 postponed to day 4
user_says("/skip")
run_at("2026-10-23T09:30")
s = state.Story(g["stories"][0])
assert s.start.isoformat() == "2026-10-23" and s.part_number_on(config.today()) == 1
assert any("tumhari image" in x for x in sent), "user's pack image not used for part 2 clip 1"
assert state.Story(state.load_global()["stories"][0]).state["image_pack"]["received"][str(p2c1)] == "USERIMG"
# a clip with no number is rejected (not guessed) while part 2 waits for clips
user_says(video="clipX")
run_at("2026-10-23T12:00")
assert any("clip number" in x for x in sent[-3:]), sent[-3:]
run_at("2026-10-23T19:30")
assert len(posted) == 3

# Day 4: /postnow without clips → posts part 2 right away (image-motion for missing scenes)
user_says("/postnow")
run_at("2026-10-24T09:30")
assert len(posted) == 6 and "clips=[]" in posted[-1][1] and "reel part 2" in posted[-1][1], posted

# Parts 3, 4 posted on their days (so nothing needs catch-up)
for day in ("25", "26"):
    user_says("/postnow")
    run_at(f"2026-10-{day}T09:30")
assert len(posted) == 12, len(posted)

# Part 5 day (10-27) after story_time → bot asks for the next idea; no answer
user_says("/postnow")
run_at("2026-10-27T10:30")
g = state.load_global()
assert g.get("idea_request") and len(g["stories"]) == 1, g
# Part 6 day (10-28) → deadline: next story generated anyway, starts after part 7 (10-29)
run_at("2026-10-28T10:30")
g = state.load_global()
assert len(g["stories"]) == 2 and g["stories"][1].startswith("2026-10-30_"), g["stories"]
assert any("meri marzi" in x for x in sent)

# /redo on the pending story, then /ok
user_says("/redo zyada emotional")
run_at("2026-10-28T11:30")
assert any("dobara likh" in x for x in sent)
user_says("/ok")
run_at("2026-10-28T12:30")
assert state.Story(g["stories"][1]).state["approved"]
user_says("/postnow")
run_at("2026-10-28T13:30")   # part 6
user_says("/postnow")
run_at("2026-10-29T09:30")   # part 7
assert len(posted) == 21 and "reel part 7" in posted[-1][1], len(posted)

# 10-30 → new story's part 1
run_at("2026-10-30T09:30")
s = state.story_for(state.load_global(), config.today())
assert s.id == g["stories"][1] and s.part_number_on(config.today()) == 1

# 10-30 run at 17:30 never happened (GitHub skipped it) → 10-31: catch-up, part 1 moves to today
run_at("2026-10-31T09:30")
assert any(x.startswith("⏩ Part 1") for x in sent), sent[-3:]
s = state.story_for(state.load_global(), config.today())
assert s.part_number_on(config.today()) == 1
user_says("/postnow")
run_at("2026-10-31T10:30")
assert "reel part 1" in posted[-1][1]

# 11-01: Cloudflare quota exhausted → one notice per day, no crash, no duplicate
real_generate = tick.images.generate
def no_quota(sc, cast, setting=None, bg_ref=None):
    raise tick.images.QuotaExceeded("daily free allocation")
tick.images.generate = no_quota
run_at("2026-11-01T09:30")
run_at("2026-11-01T10:30")
assert sum(1 for x in sent if "free image limit khatam" in x) == 1
# 11-02: quota back → part 2 caught up to today and prepared
tick.images.generate = real_generate
run_at("2026-11-02T09:30")
s = state.story_for(state.load_global(), config.today())
assert s.part_number_on(config.today()) == 2 and s.part_state(2).get("prepared"), s.state

print("✅ simulation passed —", len(sent), "telegram messages,", len(posted), "posts")
