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
        setting = {"locations": s.data.get("locations") or {}, "time_weather": p.get("time_weather", "")}
        for sc in p["scenes"]:
            it = next((i for i in _scene_items(s) if i["part"] == p["part"] and i["scene"] == sc["id"]), None)
            no = it["no"] if it else None
            have = bool(no and str(no) in received)
            refs = [f"{n} = IMG {char_no[n]:02d}" for n in sc.get("characters", []) if n in char_no]
            loc = sc.get("location", "")
            block = [f"━━━ CLIP {no:02d} — Part {p['part']} · Clip {sc['id']} ━━━" if no else
                     f"━━━ Part {p['part']} · Clip {sc['id']} ━━━",
                     (f"FIRST FRAME: IMG {no:02d}" + (" (already made)" if have else "")) if no else "FIRST FRAME: —"]
            if refs or loc in loc_no:
                block.append("REFERENCES: " + "; ".join(refs + ([f"location {loc} = IMG {loc_no[loc]:02d}"] if loc in loc_no else [])))
            where = setting_text(sc, setting)
            if where:
                block.append(where.replace("Location (must look exactly the same in every scene):", "LOCATION:")
                             .replace("Time and weather:", "TIME & WEATHER:"))
            block.append(f"SCENE: {sc['image_prompt']}")
            block.append(f"ON SCREEN: {', '.join(sc.get('characters', [])) or 'no main characters'}")
            if sc.get("emotion"):
                block.append(f"EMOTION: {sc['emotion']}")
            block.append(f"ACTION & CAMERA: {sc['video_prompt']}")
            talk = [f'{d["speaker"]}: "{d["line"]}"' for d in sc.get("dialogue", []) if d.get("speaker") != "Narrator"]
            narr = [d["line"] for d in sc.get("dialogue", []) if d.get("speaker") == "Narrator"]
            if talk:
                block.append("DIALOGUE (lip-sync):\n" + "\n".join(talk))
            if narr:
                block.append("VOICEOVER (off-screen warm female narrator, Hindi):\n" + "\n".join(f'"{x}"' for x in narr))
            if not talk and not narr:
                block.append("AUDIO: no speech, only ambient sound.")
            out += ["\n".join(block), ""]
    return "\n".join(out)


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
        for k, model in enumerate([CFG["models"]["text"], CFG["models"]["text"], *CFG["models"].get("text_backups", [])]):
            try:
                r = client.models.generate_content(
                    model=model, contents=[f, prompt],
                    config=types.GenerateContentConfig(response_mime_type="application/json", temperature=0.1))
                out = json.loads(r.text)
                no = int(out.get("no"))
                return (no, float(out.get("confidence", 0))) if any(i["no"] == no for i in pending) else (None, 0.0)
            except Exception:  # noqa: BLE001
                time.sleep(8 * (k + 1))
    finally:
        try:
            client.files.delete(name=f.name)
        except Exception:  # noqa: BLE001
            pass
    return None, 0.0
