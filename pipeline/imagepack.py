"""Image Pack: story final hote hi poori story ki saari images ki ek numbered list (characters → locations →
har part ke har scene) user ko ek prompt file mein jaati hai. User Google Flow se images banake caption mein
number ke saath bhejta hai; yahan se pata chalta hai kaunsi image kis character / location / part-scene ki hai."""
from __future__ import annotations

from pathlib import Path

from . import telegram as tg
from .config import CFG, WORK_DIR


def build_items(data: dict, cast) -> list[dict]:
    """Numbered list: characters (main + side), locations, then every scene of every part."""
    items: list[dict] = []
    for c in cast:
        items.append({"kind": "character", "slug": c.slug, "name": c.name, "look": c.look})
    for key, desc in (data.get("locations") or {}).items():
        items.append({"kind": "location", "key": key, "desc": desc})
    for key, desc in (data.get("props") or {}).items():  # bike/car jaisi cheez har scene mein same dikhe
        items.append({"kind": "prop", "key": key, "desc": desc})
    for p in data["parts"]:
        for sc in p["scenes"]:
            items.append({"kind": "scene", "part": p["part"], "scene": sc["id"]})
    for i, it in enumerate(items, 1):
        it["no"] = i
    return items


def _label(it: dict) -> str:
    if it["kind"] == "character":
        return f"Character: {it['name']}"
    if it["kind"] == "location":
        return f"Location: {it['key']}"
    if it["kind"] == "prop":
        return f"Prop: {it['key']}"
    return f"Part {it['part']} · Clip {it['scene']}"


def pack_text(data: dict, items: list[dict], cast) -> str:
    from .characters import find

    char_no = {it["name"]: it["no"] for it in items if it["kind"] == "character"}
    loc_no = {it["key"]: it["no"] for it in items if it["kind"] == "location"}
    prop_no = {it["key"]: it["no"] for it in items if it["kind"] == "prop"}
    style = " ".join(CFG["style"].split())
    out = [
        f'POKOPEAI IMAGE PACK — "{data["title"]}"',
        "",
        "HOW TO USE (Google Flow / Gemini image generation):",
        "- Generate EVERY image below SEPARATELY, one by one, in this order.",
        "- Format for all images: vertical 9:16 portrait, photorealistic, cinematic.",
        f"- Global style: {style}",
        "- Characters must look IDENTICAL in every image: first make the CHARACTER images, then attach them as "
        "reference when making locations and scenes. For scenes, also attach the listed LOCATION image so the "
        "background stays the same, and every listed PROP image so vehicles/objects never change.",
        "- No text, speech bubbles, thought bubbles, subtitles, captions, logos or watermarks in any image "
        "(names on helmets/boards are fine).",
        "- Physically correct: everyone stands or sits inside the place (on a rooftop inside the railing), seats "
        "face forward, nobody floating. Don't show TV/cinema screens or posters behind the characters unless the "
        "Shot asks for it.",
        "- Send each finished image to the Telegram bot (caption optional — the bot recognises which IMG it is; "
        "a number as caption, e.g. 7, makes it 100% sure).",
        "",
    ]
    for it in items:
        n = f"IMG {it['no']:02d}"
        if it["kind"] == "character":
            out += [f"━━━ {n} — CHARACTER: {it['name']} ━━━",
                    f"Full-body character reference, standing, facing camera, neutral friendly expression, plain softly "
                    f"lit background. Look: {it['look']}", ""]
        elif it["kind"] == "location":
            out += [f"━━━ {n} — LOCATION: {it['key']} ━━━",
                    f"Empty establishing shot of this place, no people. {it['desc']}", ""]
        elif it["kind"] == "prop":
            out += [f"━━━ {n} — PROP: {it['key']} ━━━",
                    f"Product-style reference photo of this object alone, 3/4 view, plain softly lit background, "
                    f"no people. {it['desc']}", ""]
        else:
            part = data["parts"][it["part"] - 1]
            sc = part["scenes"][it["scene"] - 1]
            refs = [f"{name} = IMG {char_no[name]:02d}" for name in sc.get("characters", []) if name in char_no]
            refs += [f"{k} = IMG {prop_no[k]:02d}" for k in sc.get("props") or [] if k in prop_no]
            loc = sc.get("location", "")
            looks = []
            for name in sc.get("characters", []):
                c = find(cast, name)
                if c:
                    looks.append(f"{c.name}: {c.look}")
            out += [f"━━━ {n} — PART {it['part']} · CLIP {it['scene']} ━━━",
                    f"Shot: {sc['image_prompt']}",
                    f"On screen exactly: {', '.join(sc.get('characters', [])) or 'no main characters'}"
                    + (f"  (references: {'; '.join(refs)})" if refs else ""),
                    *( [f"Location: {loc} (reference IMG {loc_no[loc]:02d}) — keep the background identical"]
                       if loc in loc_no else [] ),
                    *( [f"Time & weather: {part['time_weather']}"] if part.get("time_weather") else [] ),
                    *( [f"Emotion: {sc['emotion']}"] if sc.get("emotion") else [] ),
                    *( ["Looks: " + " | ".join(looks)] if looks else [] ),
                    "Composition: faces and action in the upper two-thirds.",
                    ""]
    return "\n".join(out)


def send_pack(s, cast) -> None:
    """Story final → pack banao, file + summary Telegram par bhejo."""
    items = build_items(s.data, cast)
    path = WORK_DIR / s.id / "image_pack.txt"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(pack_text(s.data, items, cast), encoding="utf-8")
    nc = sum(1 for i in items if i["kind"] == "character")
    nl = sum(1 for i in items if i["kind"] == "location")
    npr = sum(1 for i in items if i["kind"] == "prop")
    tg.send_document(path, (
        f"🖼 <b>Image Pack — {tg.esc(s.data['title'])}</b>\n"
        f"Total <b>{len(items)}</b> images: IMG 01–{nc:02d} characters, "
        f"IMG {nc + 1:02d}–{nc + nl:02d} locations, "
        + (f"IMG {nc + nl + 1:02d}–{nc + nl + npr:02d} props (bike/gaadi jaisi cheezein), " if npr else "")
        + "baaki har part ke clips.\n\n"
        "Flow mein ek-ek karke banao aur bot ko bhejo — caption ki zaroorat nahi, main dekh ke pehchan lunga "
        "(number likh doge to 100% pakka).\n"
        "Jo scene image na bhejo, uska din aane par main khud bana dunga."))
    s.state["image_pack"] = {"items": items, "received": {}}
    s.save()


def receive(s, number: int, file_id: str) -> str | None:
    """Returns a label for the confirmation, or None if the number isn't in this pack."""
    pack = s.state.get("image_pack") or {}
    item = next((it for it in pack.get("items", []) if it["no"] == number), None)
    if not item:
        return None
    pack["received"][str(number)] = file_id
    if item["kind"] == "location":  # background anchor for any image the script still has to make
        s.state.setdefault("location_refs", {})[item["key"]] = file_id
    s.save()
    return _label(item)


def progress(s) -> tuple[int, int]:
    pack = s.state.get("image_pack") or {}
    return len(pack.get("received", {})), len(pack.get("items", []))


def scene_image(s, part: int, scene: int) -> str | None:
    pack = s.state.get("image_pack") or {}
    for it in pack.get("items", []):
        if it["kind"] == "scene" and it["part"] == part and it["scene"] == scene:
            return pack["received"].get(str(it["no"]))
    return None


def apply_character_refs(s, cast) -> None:
    """User ki bheji character images ko story ke frozen cast mein reference bana do."""
    pack = s.state.get("image_pack") or {}
    for it in pack.get("items", []):
        fid = pack.get("received", {}).get(str(it["no"]))
        if it["kind"] != "character" or not fid or it.get("applied"):
            continue
        c = next((c for c in cast if c.slug == it["slug"]), None)
        if c:
            for old in c.ref_images_dir.glob("ref*"):
                old.unlink()
            from . import storage
            path = storage.fetch(fid, c.ref_images_dir / "ref_front.jpg")
            c.ref_images = [path]
            it["applied"] = True
    s.save()


def pack_path(s) -> Path:
    return WORK_DIR / s.id / "image_pack.txt"


def _item_desc(data: dict, it: dict) -> str:
    if it["kind"] == "character":
        return f"CHARACTER reference of {it['name']}: {it['look']}"
    if it["kind"] == "location":
        return f"LOCATION (empty place, no people) '{it['key']}': {it['desc']}"
    if it["kind"] == "prop":
        return f"PROP (object alone, no people) '{it['key']}': {it['desc']}"
    sc = data["parts"][it["part"] - 1]["scenes"][it["scene"] - 1]
    return (f"SCENE Part {it['part']} Clip {it['scene']}: characters {', '.join(sc.get('characters', [])) or 'none'}; "
            f"location {sc.get('location', '?')}; {sc['image_prompt']}")


def identify(s, image_path: Path) -> tuple[int | None, float]:
    """Bina caption wali image: Gemini dekh ke batata hai ye pack ka kaunsa number hai (jo abhi baaki hain unme se)."""
    import json
    import time

    from google import genai
    from google.genai import types
    from PIL import Image

    from .config import secret

    pack = s.state.get("image_pack") or {}
    pending = [it for it in pack.get("items", []) if str(it["no"]) not in pack.get("received", {})]
    if not pending:
        return None, 0.0
    listing = "\n".join(f"{it['no']}: {_item_desc(s.data, it)}" for it in pending)
    prompt = ("This image was made for an AI story. Which ONE of the numbered items below does it show? "
              "Character references show one character alone on a plain background; locations show an empty place; "
              "scenes show characters doing something in a location.\n\n" + listing +
              '\n\nReturn ONLY JSON: {"no": <number>, "confidence": <0..1>}')
    from . import gemini
    try:
        r = gemini.generate([Image.open(image_path), prompt],
                            types.GenerateContentConfig(response_mime_type="application/json", temperature=0.1),
                            validate=json.loads)
        out = json.loads(r.text)
        no = int(out.get("no"))
        return (no, float(out.get("confidence", 0))) if any(it["no"] == no for it in pending) else (None, 0.0)
    except Exception:  # noqa: BLE001
        return None, 0.0


def reassign(s, file_id: str, number: int) -> str | None:
    """User ne bot ke andaze ko sudhara: image ko naye number par le jao."""
    pack = s.state.get("image_pack") or {}
    for k, v in list(pack.get("received", {}).items()):
        if v == file_id:
            del pack["received"][k]
    return receive(s, number, file_id)


def identify_names(s, entries: list[tuple[str, str]]) -> dict[str, tuple[int, float]]:
    """Flow image file naam (scene ka chhota description) → EK Gemini call mein IMG numbers se milao."""
    import json

    from google.genai import types

    from . import gemini

    pack = s.state.get("image_pack") or {}
    pending = [it for it in pack.get("items", []) if str(it["no"]) not in pack.get("received", {})]
    if not entries or not pending:
        return {}
    keys = {f"F{i}": k for i, (k, _) in enumerate(entries, 1)}
    listing = "\n".join(f"{it['no']}: {_item_desc(s.data, it)}" for it in pending)
    files = "\n".join(f"F{i}: {Path(n).stem}" for i, (_, n) in enumerate(entries, 1))
    prompt = ("Image files were auto-named by the generator from their prompt. Match each FILE to the ONE numbered ITEM "
              "it most likely shows (character reference = one character alone; location = empty place; scene = "
              "characters doing something). Use null if unsure.\n\nITEMS:\n" + listing + "\n\nFILES:\n" + files +
              '\n\nReturn ONLY JSON: {"matches": [{"file": "F1", "no": <number or null>, "confidence": <0..1>}]}')
    r = gemini.generate(prompt, types.GenerateContentConfig(response_mime_type="application/json", temperature=0.1),
                        validate=json.loads)
    valid = {it["no"] for it in pending}
    out = {}
    for m in json.loads(r.text).get("matches", []):
        key = keys.get(str(m.get("file", "")).strip())
        if key and m.get("no") is not None and int(m["no"]) in valid:
            out[key] = (int(m["no"]), float(m.get("confidence", 0)))
    return out
