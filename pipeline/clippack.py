"""Clip Pack: poore hafte ke saare clips ek .txt mein (CLIP number = us scene ki Image Pack wali IMG number).
User saari clips ek saath Flow mein banake bhej deta hai (caption optional — Gemini video dekh ke pehchanta hai);
roz us part ki clips yahin se uthti hain → seedha AI edit → preview → approval."""
from __future__ import annotations

import json
import time
from pathlib import Path

from . import telegram as tg
from .config import CFG, WORK_DIR


def _scene_items(s) -> list[dict]:
    pack = s.state.get("image_pack") or {}
    return [it for it in pack.get("items", []) if it["kind"] == "scene"]


def pack_text(s, cast) -> str:
    from .characters import find
    from .images import setting_text
    from .prompts import RULES

    items = (s.state.get("image_pack") or {}).get("items", [])
    char_no = {it["name"]: it["no"] for it in items if it["kind"] == "character"}
    loc_no = {it["key"]: it["no"] for it in items if it["kind"] == "location"}
    received = (s.state.get("image_pack") or {}).get("received", {})
    looks = [f"- {c.name} (reference IMG {char_no[c.name]:02d}): {c.look}" for c in cast if c.name in char_no]
    out = [
        f'POKOPEAI CLIP PACK — "{s.data["title"]}" (all {s.num_parts} parts)',
        "",
        "HOW TO USE (Google Flow):",
        "- Make every CLIP below as a SEPARATE video, one by one. Do not merge clips.",
        "- Every clip: vertical 9:16 (1080x1920), 8 seconds, ONE continuous shot, photorealistic, cinematic.",
        "- CLIP number = the IMG number of its scene image. Use that image (e.g. CLIP 07 → IMG 07) as the FIRST FRAME "
        "(Frames to Video). Also add the listed character and location images as references/ingredients so faces, "
        "outfits and backgrounds stay identical across the whole story.",
        "- If you don't have that IMG, make it with Text to Video using the SCENE line.",
        "- Send the finished clips to the Telegram bot (caption optional — a number like 07 makes it 100% sure).",
        "",
        "LANGUAGE: Hindi — natural conversational Hindi, native North Indian accent, correct Hindi pronunciation "
        "(retroflex ट ड, aspirated ख घ, nasal ं); English loan words in an Indian accent; speak every line exactly "
        "as written, clearly, finishing inside the 8 seconds.",
        "",
        "CHARACTERS (identical in every clip):",
        *looks,
        "",
        RULES,
        "",
    ]
    for p in s.data["parts"]:
        out.append(f"══════════ PART {p['part']}/{s.num_parts}: {p.get('title', '')} ══════════")
        for sc in p["scenes"]:
            out += [clip_block(s, p["part"], sc["id"])[0], ""]
    return "\n".join(out)


def clip_block(s, part_no: int, scene_id: int) -> tuple[str, dict]:
    """Ek clip ka strict Flow block + {"no", "first", "refs"} (kaunsi IMG lagani hain)."""
    from .images import setting_text

    items = (s.state.get("image_pack") or {}).get("items", [])
    char_no = {it["name"]: it["no"] for it in items if it["kind"] == "character"}
    loc_no = {it["key"]: it["no"] for it in items if it["kind"] == "location"}
    prop_no = {it["key"]: it["no"] for it in items if it["kind"] == "prop"}
    received = (s.state.get("image_pack") or {}).get("received", {})
    p = s.data["parts"][part_no - 1]
    sc = p["scenes"][scene_id - 1]
    setting = {"locations": s.data.get("locations") or {}, "time_weather": p.get("time_weather", ""),
               "props": s.data.get("props") or {}}
    it = next((i for i in _scene_items(s) if i["part"] == part_no and i["scene"] == scene_id), None)
    no = it["no"] if it else None
    refs = [f"{n} = IMG {char_no[n]:02d}" for n in sc.get("characters", []) if n in char_no]
    loc = sc.get("location", "")
    if loc in loc_no:
        refs.append(f"location {loc} = IMG {loc_no[loc]:02d}")
    refs += [f"{k} = IMG {prop_no[k]:02d}" for k in sc.get("props") or [] if k in prop_no]
    block = [f"━━━ CLIP {no:02d} — Part {part_no} · Clip {scene_id} ━━━" if no else f"━━━ Part {part_no} · Clip {scene_id} ━━━",
             (f"FIRST FRAME: IMG {no:02d}" + (" (already made)" if str(no) in received else "")) if no else "FIRST FRAME: —"]
    if refs:
        block.append("REFERENCES: " + "; ".join(refs))
    where = setting_text(sc, setting)
    if where:
        block.append(where.replace("Location (must look exactly the same in every scene):", "LOCATION:")
                     .replace("Time and weather:", "TIME & WEATHER:"))
    block.append("FORMAT: vertical 9:16, 8 seconds, one continuous shot, photorealistic; Hindi speech with native "
                 "North Indian pronunciation; no text/subtitles/speech bubbles/logos; keep characters and background identical "
                 "to the reference images.")
    block.append(f"SCENE: {sc['image_prompt']}")
    block.append(f"ON SCREEN: {', '.join(sc.get('characters', [])) or 'no main characters'}")
    if sc.get("emotion"):
        block.append(f"EMOTION: {sc['emotion']}")
    block.append(f"ACTION & CAMERA: {sc['video_prompt']}")
    from .prompts import TIMING, say

    talk = [say(d) for d in sc.get("dialogue", []) if d.get("speaker") != "Narrator"]
    narr = [d["line"] for d in sc.get("dialogue", []) if d.get("speaker") == "Narrator"]
    if talk:
        block.append(f"DIALOGUE (lip-sync, tone: {sc.get('emotion') or 'natural'}). Speak EVERY line in full, word "
                     "for word — do not drop, shorten or cut any part; all lines finish before the clip ends:\n"
                     + "\n".join(talk) + "\n" + TIMING)
    if narr:
        block.append("VOICEOVER (off-screen warm female narrator, Hindi):\n" + "\n".join(f'"{x}"' for x in narr))
    if not talk and not narr:
        block.append("AUDIO: no speech, only ambient sound.")
    return "\n".join(block), {"no": no, "first": no, "refs": refs}


def send_missing(s, part_no: int, scene_ids: list[int]) -> None:
    """Missing clips: har ek ka prompt + Flow project se kaunsi images lagani hain."""
    for sid in scene_ids:
        text, info = clip_block(s, part_no, sid)
        no = info["no"]
        head = [f"⚠️ <b>CLIP {no:02d} missing</b> — Part {part_no} · Clip {sid}" if no else
                f"⚠️ <b>Part {part_no} · Clip {sid} missing</b>",
                "🖼 <b>Flow project se ye images lo:</b>"]
        if no:
            head.append(f"   • FIRST FRAME: <b>IMG {no:02d}</b>")
        if info["refs"]:
            head.append("   • " + " · ".join(tg.esc(r) for r in info["refs"]))
        head.append("🎥 Prompt (tap = copy):")
        tg.send("\n".join(head) + f"\n<code>{tg.esc(text)}</code>")


def send_pack(s, cast) -> Path:
    path = WORK_DIR / s.id / "clip_pack.txt"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(pack_text(s, cast), encoding="utf-8")
    total = sum(len(p["scenes"]) for p in s.data["parts"])
    tg.send_document(path, (
        f"🎬 <b>Clip Pack — {tg.esc(s.data['title'])}</b>\n"
        f"Poore hafte ke <b>{total}</b> clips. CLIP number = us scene ki IMG number.\n"
        "Flow mein saari bana lo aur ek saath bhej do — caption ki zaroorat nahi, main dekh ke pehchan lunga.\n"
        "Roz bas preview aayega → 🚀 Post karo."))
    s.state.setdefault("clip_pack", {"received": {}})
    s.save()
    return path


def receive(s, number: int, file_id: str) -> str | None:
    it = next((i for i in _scene_items(s) if i["no"] == number), None)
    if not it:
        return None
    s.state.setdefault("clip_pack", {"received": {}})["received"][str(number)] = file_id
    s.save()
    return f"Part {it['part']} · Clip {it['scene']}"


def clips_for_part(s, part: int) -> dict[str, str]:
    """{scene_id: file_id} — is part ki jo clips pack se aa chuki hain."""
    rec = (s.state.get("clip_pack") or {}).get("received", {})
    return {str(i["scene"]): rec[str(i["no"])] for i in _scene_items(s) if i["part"] == part and str(i["no"]) in rec}


def progress(s) -> tuple[int, int]:
    return len((s.state.get("clip_pack") or {}).get("received", {})), len(_scene_items(s))


def identify(s, video: Path) -> tuple[int | None, float]:
    """Bina caption wali clip: Gemini video dekh ke batata hai kaunsa CLIP hai."""
    from google import genai
    from google.genai import types

    from .config import secret

    rec = (s.state.get("clip_pack") or {}).get("received", {})
    pending = [i for i in _scene_items(s) if str(i["no"]) not in rec]
    if not pending:
        return None, 0.0
    lines = []
    for it in pending:
        sc = s.data["parts"][it["part"] - 1]["scenes"][it["scene"] - 1]
        talk = " / ".join(f'{d["speaker"]}: {d["line"]}' for d in sc.get("dialogue", [])) or "no speech"
        lines.append(f"{it['no']}: Part {it['part']} Clip {it['scene']} — characters {', '.join(sc.get('characters', []))}; "
                     f"location {sc.get('location', '?')}; {sc['video_prompt']} | speech: {talk}")
    prompt = ("This short video clip was made for one scene of an AI story. Watch it (and listen to the speech) and say "
              "which ONE numbered scene below it is.\n\n" + "\n".join(lines) +
              '\n\nReturn ONLY JSON: {"no": <number>, "confidence": <0..1>}')
    client = genai.Client(api_key=secret("GEMINI_API_KEY"))
    f = client.files.upload(file=str(video), config={"mime_type": "video/mp4"})
    for _ in range(60):
        if f.state is None or getattr(f.state, "name", str(f.state)) == "ACTIVE":
            break
        time.sleep(2)
        f = client.files.get(name=f.name)
    try:
        from . import gemini
        try:
            r = gemini.generate([f, prompt], types.GenerateContentConfig(response_mime_type="application/json",
                                                                        temperature=0.1), validate=json.loads)
            out = json.loads(r.text)
            no = int(out.get("no"))
            return (no, float(out.get("confidence", 0))) if any(i["no"] == no for i in pending) else (None, 0.0)
        except Exception:  # noqa: BLE001
            return None, 0.0
    finally:
        try:
            client.files.delete(name=f.name)
        except Exception:  # noqa: BLE001
            pass
    return None, 0.0


def identify_names(s, entries: list[tuple[str, str]]) -> dict[str, tuple[int, float]]:
    """Flow file ke naam scene ka chhota description hote hain → saare naam EK Gemini call mein scenes se milao.
    entries = [(key, file_name)] → {key: (clip_no, confidence)}."""
    from google import genai
    from google.genai import types

    from .config import secret

    rec = (s.state.get("clip_pack") or {}).get("received", {})
    pending = [i for i in _scene_items(s) if str(i["no"]) not in rec]
    if not entries or not pending:
        return {}
    scenes = []
    for it in pending:
        sc = s.data["parts"][it["part"] - 1]["scenes"][it["scene"] - 1]
        talk = " / ".join(d["line"] for d in sc.get("dialogue", []))
        scenes.append(f"{it['no']}: Part {it['part']} Clip {it['scene']} — {', '.join(sc.get('characters', []))}; "
                      f"{sc['image_prompt']} | {sc['video_prompt']} | {talk}")
    keys = {f"F{i}": k for i, (k, _) in enumerate(entries, 1)}
    files = "\n".join(f"F{i}: {Path(n).stem}" for i, (_, n) in enumerate(entries, 1))
    prompt = ("Video files were auto-named by the generator from their scene description. Match each FILE to the ONE "
              "SCENE number it most likely shows. Two different files can be retakes of the same scene — then give both "
              "the same number but lower confidence. Use null if unsure.\n\nSCENES:\n" + "\n".join(scenes) +
              "\n\nFILES:\n" + files +
              '\n\nReturn ONLY JSON: {"matches": [{"file": "F1", "no": <number or null>, "confidence": <0..1>}]}')
    from . import gemini
    r = gemini.generate(prompt, types.GenerateContentConfig(response_mime_type="application/json", temperature=0.1),
                        validate=json.loads)
    valid = {i["no"] for i in pending}
    out = {}
    for m in json.loads(r.text).get("matches", []):
        key = keys.get(str(m.get("file", "")).strip())
        if key and m.get("no") is not None and int(m["no"]) in valid:
            out[key] = (int(m["no"]), float(m.get("confidence", 0)))
    return out


def assign_batch(s, videos: list[tuple[str, Path]]) -> dict[str, tuple[int, float]]:
    """Saari clips EK Gemini call mein (video + awaaz) dekh ke one-to-one scenes par lagao.
    videos = [(key, path)] → {key: (clip_no, confidence)}; ek scene par do clips kabhi nahi."""
    from google.genai import types

    from . import gemini

    rec = (s.state.get("clip_pack") or {}).get("received", {})
    pending = [i for i in _scene_items(s) if str(i["no"]) not in rec]
    if not videos or not pending:
        return {}
    scenes = []
    for it in pending:
        sc = s.data["parts"][it["part"] - 1]["scenes"][it["scene"] - 1]
        talk = " / ".join(f'{d["speaker"]}: {d["line"]}' for d in sc.get("dialogue", [])) or "no speech"
        scenes.append(f"S{it['no']}: Part {it['part']} Clip {it['scene']} — on screen {', '.join(sc.get('characters', []))}; "
                      f"{sc['image_prompt']} | action: {sc['video_prompt']} | speech: {talk}")
    import shutil
    import tempfile

    client = gemini.client()
    ups = []
    tmp = Path(tempfile.mkdtemp())
    try:
        for i, (_, path) in enumerate(videos, 1):  # ASCII naam — "…" jaise characters upload tod dete hain
            safe = tmp / f"v{i}.mp4"
            shutil.copy(path, safe)
            ups.append(client.files.upload(file=str(safe), config={"mime_type": "video/mp4"}))
        for i, up in enumerate(ups):
            for _ in range(90):
                if getattr(up.state, "name", str(up.state)) == "ACTIVE":
                    break
                time.sleep(2)
                up = client.files.get(name=up.name)
            ups[i] = up
        contents = [f"You will see {len(videos)} short video clips (V1…V{len(videos)}) made for ONE story, and the list "
                    "of story scenes below. Watch every clip and LISTEN to the Hindi speech. Assign each clip to exactly "
                    "ONE scene, one-to-one (no scene gets two clips). Spoken words are the strongest evidence. If a clip "
                    "matches no scene, give null.\n\nSCENES:\n" + "\n".join(scenes) +
                    '\n\nReturn ONLY JSON: {"assign": [{"clip": "V1", "scene": "S5", "confidence": 0.9}]}']
        for i, up in enumerate(ups, 1):
            contents += [f"V{i}:", up]
        r = gemini.generate(contents, types.GenerateContentConfig(response_mime_type="application/json", temperature=0.1),
                            validate=json.loads)
    finally:
        for up in ups:
            try:
                client.files.delete(name=up.name)
            except Exception:  # noqa: BLE001
                pass
        shutil.rmtree(tmp, ignore_errors=True)
    valid, used, out = {i["no"] for i in pending}, set(), {}
    for a in sorted(json.loads(r.text).get("assign", []), key=lambda x: -float(x.get("confidence") or 0)):
        try:
            idx = int(str(a.get("clip", "")).lstrip("Vv")) - 1
            no = int(str(a.get("scene") or "").lstrip("Ss"))
        except ValueError:
            continue
        if 0 <= idx < len(videos) and no in valid and no not in used:  # one-to-one pakka
            used.add(no)
            out[videos[idx][0]] = (no, float(a.get("confidence") or 0))
    return out
