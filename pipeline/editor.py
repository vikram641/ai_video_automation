"""AI editor: Gemini watches the clips and returns an edit decision list (EDL):
trim points, speed ramps (slow-mo / fast) outside speech, speech window (for captions) and a transition
per cut. video.build_reel applies it. If anything fails the reel falls back to the simple edit."""
from __future__ import annotations

import json
import time
from pathlib import Path

from .config import CFG, secret

TRANSITIONS = {"cut", "dissolve", "fade", "fadeblack", "fadewhite", "slideleft", "slideright",
               "smoothleft", "smoothright", "circleopen", "zoomin", "wipeleft", "wiperight"}

PROMPT = """You are a professional short-form video editor (Instagram Reels / YouTube Shorts).
Below are the {n} clips of ONE episode, in story order. Each clip already has its own voice/dialogue audio.
Story: "{title}" — Part {part}: "{part_title}".

Scenes:
{scenes}

Watch every clip and plan the edit so the episode feels like one smooth, continuous film — viewers must not feel
that separate clips were stitched together.

For each clip return:
- trim_start / trim_end (seconds, in the clip's own timeline): cut dead frames, frozen starts, AI glitches or
  awkward endings; keep every spoken word.
- speech_start / speech_end: when the spoken dialogue/voiceover begins and ends (null if no speech).
- segments: consecutive pieces covering trim_start→trim_end, each with a speed:
  * speed MUST be 1.0 for any piece that overlaps speech (never change speed while someone talks).
  * 0.6–0.85 = slow motion for emotional/dramatic moments without speech (eye contact, a reveal, rain, a fall).
  * 1.15–1.5 = speed up for slow walking, waiting, repetitive or boring motion without speech.
  * 1.0 otherwise. Use speed changes only where they clearly help.
- transition_to_next (omit for the last clip): choose by the motion and meaning at the cut:
  * "cut" (duration 0) when the action continues across the cut or for punchy energy,
  * "dissolve" 0.3–0.6 for calm continuity in the same place,
  * "fadeblack" 0.5–0.8 for a time jump, location change or heavy emotion,
  * "smoothleft"/"smoothright"/"slideleft"/"slideright" 0.25–0.4 when there is strong sideways movement,
  * "zoomin"/"circleopen" 0.3–0.5 for a dramatic reveal.
  Allowed types: {allowed}.
The whole episode must be AT LEAST {min_seconds} seconds — trim only real junk (glitches, frozen frames), never
good acting or reactions; speed up only when it is truly boring, so the final length stays above {min_seconds} s.

Return ONLY JSON:
{{"clips": [{{"id": 1, "trim_start": 0.2, "trim_end": 7.8, "speech_start": 1.0, "speech_end": 6.5,
  "segments": [{{"from": 0.2, "to": 1.0, "speed": 0.8}}, {{"from": 1.0, "to": 7.8, "speed": 1.0}}],
  "transition_to_next": {{"type": "dissolve", "duration": 0.4}}, "note": "why"}}]}}"""


def plan(part: dict, title: str, clips: dict[int, Path], durations: dict[int, float]) -> dict:
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=secret("GEMINI_API_KEY"))
    uploaded = {}
    for sid, path in clips.items():
        f = client.files.upload(file=str(path), config={"mime_type": "video/mp4"})
        for _ in range(60):
            if f.state is None or getattr(f.state, "name", str(f.state)) == "ACTIVE":
                break
            time.sleep(2)
            f = client.files.get(name=f.name)
        uploaded[sid] = f

    scene_lines = []
    contents: list = []
    for sc in part["scenes"]:
        sid = sc["id"]
        talk = " / ".join(f'{d["speaker"]}: {d["line"]}' for d in sc.get("dialogue", [])) or "(no speech)"
        scene_lines.append(f"Clip {sid} ({durations[sid]:.1f}s, location: {sc.get('location', '?')}, "
                           f"emotion: {sc.get('emotion', '?')}): {sc.get('video_prompt', '')} | Speech: {talk}")
    prompt = PROMPT.format(n=len(clips), title=title, part=part["part"], part_title=part.get("title", ""),
                           scenes="\n".join(scene_lines), allowed=", ".join(sorted(TRANSITIONS)),
                           min_seconds=_min_seconds())
    contents.append(prompt)
    for sc in part["scenes"]:
        contents += [f"Clip {sc['id']}:", uploaded[sc["id"]]]

    from . import gemini
    resp = gemini.generate(contents, types.GenerateContentConfig(response_mime_type="application/json", temperature=0.3),
                           validate=json.loads)
    for f in uploaded.values():
        try:
            client.files.delete(name=f.name)
        except Exception:  # noqa: BLE001
            pass
    return sanitize(json.loads(resp.text), part, durations)


def sanitize(edl: dict, part: dict, durations: dict[int, float]) -> dict:
    """Clamp everything to safe values so a bad answer can never break the render or the lip-sync."""
    by_id = {int(c.get("id", 0)): c for c in edl.get("clips", [])}
    out = []
    ids = [sc["id"] for sc in part["scenes"]]
    for i, sid in enumerate(ids):
        c, length = by_id.get(sid, {}), durations[sid]
        ts = min(max(float(c.get("trim_start") or 0), 0.0), max(length - 2.0, 0.0))
        te = max(min(float(c.get("trim_end") or length), length), ts + 2.0)
        ss, se = c.get("speech_start"), c.get("speech_end")
        speech = None
        if ss is not None and se is not None and float(se) > float(ss):
            ss, se = max(float(ss), ts), min(float(se), te)
            if se > ss:
                speech = (ss, se)
                ts, te = min(ts, ss), max(te, se)  # never trim spoken words
        segs = []
        for s in c.get("segments") or []:
            a, b = max(float(s.get("from", ts)), ts), min(float(s.get("to", te)), te)
            if b - a < 0.1:
                continue
            sp = min(max(float(s.get("speed", 1.0)), 0.5), 1.6)
            if speech and a < speech[1] and b > speech[0]:
                sp = 1.0  # speech par speed kabhi nahi badlegi
            segs.append([a, b, sp])
        segs.sort()
        clean, cur = [], ts  # make segments contiguous ts→te
        for a, b, sp in segs:
            if a > cur + 0.05:
                clean.append([cur, a, 1.0])
            a = max(a, cur)
            if b > a:
                clean.append([a, b, sp])
                cur = b
        if cur < te - 0.05:
            clean.append([cur, te, 1.0])
        tr = c.get("transition_to_next") or {}
        ttype = tr.get("type", "dissolve") if tr.get("type") in TRANSITIONS else "dissolve"
        tdur = 0.0 if ttype == "cut" else min(max(float(tr.get("duration", 0.4)), 0.2), 0.9)
        out.append({"id": sid, "trim": [ts, te], "speech": list(speech) if speech else None,
                    "segments": clean or [[ts, te, 1.0]],
                    "transition": None if i == len(ids) - 1 else {"type": ttype, "duration": tdur},
                    "note": str(c.get("note", ""))[:200]})
    return {"clips": _keep_min_length(out, durations, _min_seconds())}


def _min_seconds() -> float:
    return float(CFG["story"].get("min_seconds", 60))


def _length(clips: list[dict]) -> float:
    body = sum((b - a) / sp for c in clips for a, b, sp in c["segments"])
    return body - sum((c["transition"] or {}).get("duration", 0) for c in clips)


def _keep_min_length(clips: list[dict], durations: dict[int, float], floor: float) -> list[dict]:
    """Editor ne zyada kaat diya to reel {floor} sec se chhoti na ho: pehle speed-up hatao, phir trims wapas."""
    if _length(clips) >= floor:
        return clips
    for c in clips:
        c["segments"] = [[a, b, min(sp, 1.0)] for a, b, sp in c["segments"]]
    for c in clips:
        if _length(clips) >= floor:
            break
        ts, te = c["trim"]
        full = durations[c["id"]]
        c["segments"] = ([[0.0, ts, 1.0]] if ts > 0.05 else []) + c["segments"] + (
            [[te, full, 1.0]] if full - te > 0.05 else [])
        c["trim"] = [0.0, full]
    return clips


def simple(part: dict, durations: dict[int, float], fade: float, transition_for) -> dict:
    """Fallback EDL: full clips, normal speed, location-based dissolve/fadeblack."""
    out = []
    ids = [sc["id"] for sc in part["scenes"]]
    for i, sid in enumerate(ids):
        length = durations[sid]
        tr = None
        if i < len(ids) - 1:
            ttype = transition_for(part, i)
            tr = {"type": ttype, "duration": fade if ttype == "dissolve" else fade * 1.5}
        out.append({"id": sid, "trim": [0.0, length], "speech": None, "segments": [[0.0, length, 1.0]],
                    "transition": tr, "note": "fallback"})
    return {"clips": out}
