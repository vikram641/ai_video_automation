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
    return f"Part {it['part']} · Clip {it['scene']}"


def pack_text(data: dict, items: list[dict], cast) -> str:
    from .characters import find

    char_no = {it["name"]: it["no"] for it in items if it["kind"] == "character"}
    loc_no = {it["key"]: it["no"] for it in items if it["kind"] == "location"}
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
        "background stays the same.",
        "- No text, captions, logos or watermarks in any image (names on helmets/boards are fine).",
        "- Send each finished image to the Telegram bot with ONLY its number as the caption (e.g. 7).",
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
        else:
            part = data["parts"][it["part"] - 1]
            sc = part["scenes"][it["scene"] - 1]
            refs = [f"{name} = IMG {char_no[name]:02d}" for name in sc.get("characters", []) if name in char_no]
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
    tg.send_document(path, (
        f"🖼 <b>Image Pack — {tg.esc(s.data['title'])}</b>\n"
        f"Total <b>{len(items)}</b> images: IMG 01–{nc:02d} characters, "
        f"IMG {nc + 1:02d}–{nc + nl:02d} locations, baaki har part ke clips.\n\n"
        "Flow mein ek-ek karke banao aur bot ko bhejo — <b>caption mein sirf number</b> (jaise 7).\n"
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
            path = tg.download(fid, c.ref_images_dir / "ref_front.jpg")
            c.ref_images = [path]
            it["applied"] = True
    s.save()


def pack_path(s) -> Path:
    return WORK_DIR / s.id / "image_pack.txt"
