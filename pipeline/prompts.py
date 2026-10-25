"""Strict, copy-paste-ready prompts for Google Flow (Veo) — one per scene."""
from __future__ import annotations

from .characters import Character, find
from .images import soften


def _looks(scene: dict, cast: list[Character]) -> str:
    out = []
    for name in scene.get("characters", []):
        c = find(cast, name)
        if c:
            out.append(f"- {c.name}: {c.look}")
    return "\n".join(out)


def say(d: dict) -> str:
    """Speaker (acting direction): "line" — Flow ko batata hai kaise bolna hai."""
    how = (d.get("delivery") or "").strip()
    return f'{d["speaker"]}{f" ({how})" if how else ""}: "{d["line"]}"'


TIMING = ("TIMING: ~1 s of action before the first word, a short natural pause between lines, last word finished "
          "by ~7 s, then hold the reaction until the end — never cut a word.")


RULES = """RULES:
- Photorealistic, cinematic, natural real-world motion and physics.
- Keep every character's face, fur, body, clothes and colors exactly the same for the whole clip.
- Do NOT add new characters or people in the foreground, text, captions, subtitles, speech or thought bubbles,
  logos or watermarks.
- Physically correct staging: characters stay inside the place (on a rooftop inside the railing), seats face
  forward, vehicles and props keep exactly the same look as in the reference images.
- Do NOT change outfits, morph faces, cut to another shot or change the location.
- Only the voices given above are heard, with exactly those words — every line spoken in full, none dropped or
  cut short, all finished before the clip ends. No background music (added later in editing), no extra speech.
- Pronunciation: native Hindi speakers; pronounce Hindi sounds correctly (retroflex ट ड, aspirated ख घ, nasal ं);
  English loan words (like "madam", "sorry") in an Indian accent; no mumbling, no skipped words."""


def flow_prompt(scene: dict, cast: list[Character], from_image: bool = True, ctx: dict | None = None) -> str:
    """ctx: {"story": title, "part": n, "parts": 7, "part_title": ..., "scenes": 6} (optional)."""
    looks = _looks(scene, cast)
    ctx = ctx or {}
    spec = ["FORMAT: Vertical 9:16 portrait (1080x1920), 8 seconds, single continuous shot, photorealistic."]
    if ctx:
        spec.insert(0, f'STORY: "{ctx["story"]}" — Part {ctx["part"]}/{ctx["parts"]} "{ctx["part_title"]}", '
                       f'Scene {scene["id"]}/{ctx["scenes"]}.')
    spec.append("LANGUAGE: Hindi — all spoken words in natural, conversational Hindi with a native North Indian "
                "accent and correct Hindi pronunciation (do NOT anglicise words, no American/British accent). "
                "Speak every line exactly as written, word for word, clearly and at a natural pace.")
    spec.append("MODE: " + ("Image to video — animate the provided image. Start exactly from this frame "
                            "(same characters, outfits, lighting, location)." if from_image
                            else "Text to video (no image)."))
    from .images import setting_text
    where = setting_text(scene, ctx.get("setting"))
    if where:
        spec.append(where.replace("Location (must look exactly the same in every scene):", "LOCATION:")
                    .replace("Time and weather:", "TIME & WEATHER:")
                    + ("\nKeep the background exactly as in the image." if from_image else ""))
    body = f"ACTION & CAMERA: {scene['video_prompt']}"
    if not from_image:
        body = f"SCENE: {soften(scene['image_prompt']).split(chr(10))[0]}\n" + body
    parts = ["\n".join(spec), body]
    lines = [say(d) for d in scene.get("dialogue", []) if d.get("speaker") != "Narrator"]
    narr = [d["line"] for d in scene.get("dialogue", []) if d.get("speaker") == "Narrator"]
    if lines:
        parts.append("DIALOGUE (Hindi, natural acting, clear voice, accurate lip-sync, finish all lines within the clip, "
                     f"tone: {scene.get('emotion') or 'natural'}; speak EVERY line in full, none dropped or cut):\n"
                     + "\n".join(lines) + "\n" + TIMING)
    if narr:
        parts.append("VOICEOVER (off-screen narrator — warm, emotional female voice, Hindi, no lip movement):\n"
                     + "\n".join(f'"{x}"' for x in narr))
    if not lines and not narr:
        parts.append("AUDIO: no speech — only natural ambient sound of the scene.")
    if looks:
        parts.append("CHARACTERS (anthropomorphic animals with human bodies):\n" + looks)
    parts.append(RULES)
    return "\n\n".join(parts)


def part_prompt(story_title: str, part: dict, total_parts: int, cast: list[Character], setting: dict,
                has_image: dict[int, bool]) -> str:
    """Ek part ke saare clips ka EK prompt: common rules ek baar, phir CLIP 1…N blocks.
    Flow har block se alag 8-sec clip banata hai; user caption mein clip number ke saath bhejta hai."""
    from .images import setting_text

    names: list[str] = []
    for sc in part["scenes"]:
        for nm in sc.get("characters", []):
            if nm not in names:
                names.append(nm)
    looks = []
    for nm in names:
        c = find(cast, nm)
        if c:
            looks.append(f"- {c.name}: {c.look}")
    n = len(part["scenes"])
    out = [
        f'STORY: "{story_title}" — Part {part["part"]}/{total_parts} "{part.get("title", "")}"',
        f"Make {n} SEPARATE video clips, one for each CLIP block below, in order (CLIP 1 … CLIP {n}). "
        "Do not merge clips. Each clip: vertical 9:16 (1080x1920), 8 seconds, single continuous shot, photorealistic.",
        "For a clip marked [IMAGE], use Frames to Video with the photo labelled with the same CLIP number as the "
        "first frame — keep its characters, outfits, lighting and background exactly. [TEXT] = Text to Video.",
        "Save/send each finished clip with its clip number (CLIP 1, CLIP 2 …) — send it to the bot with only the "
        "number as caption.",
        "LANGUAGE: Hindi — natural conversational Hindi, native North Indian accent, correct Hindi pronunciation "
        "(retroflex ट ड, aspirated ख घ, nasal ं); English loan words in an Indian accent; speak every line exactly "
        "as written, clearly, finishing inside the 8 seconds.",
    ]
    if looks:
        out.append("CHARACTERS (keep identical in every clip):\n" + "\n".join(looks))
    out.append(RULES)
    for sc in part["scenes"]:
        sid = sc["id"]
        block = [f"━━━━ CLIP {sid} of {n} {'[IMAGE]' if has_image.get(sid) else '[TEXT]'} ━━━━"]
        where = setting_text(sc, setting)
        if where:
            block.append(where.replace("Location (must look exactly the same in every scene):", "LOCATION:")
                         .replace("Time and weather:", "TIME & WEATHER:"))
        if not has_image.get(sid):
            block.append(f"SCENE: {sc['image_prompt']}")
        block.append(f"ON SCREEN: {', '.join(sc.get('characters', [])) or 'no main characters'}")
        block.append(f"ACTION & CAMERA: {sc['video_prompt']}")
        talk = [say(d) for d in sc.get("dialogue", []) if d.get("speaker") != "Narrator"]
        narr = [d["line"] for d in sc.get("dialogue", []) if d.get("speaker") == "Narrator"]
        if talk:
            block.append(f"DIALOGUE (lip-sync, tone: {sc.get('emotion') or 'natural'}). Speak EVERY line in full, "
                         "word for word, none dropped or cut:\n" + "\n".join(talk) + "\n" + TIMING)
        if narr:
            block.append("VOICEOVER (off-screen warm female narrator, Hindi):\n" + "\n".join(f'"{x}"' for x in narr))
        if not talk and not narr:
            block.append("AUDIO: no speech, only ambient sound.")
        out.append("\n".join(block))
    return "\n\n".join(out)
