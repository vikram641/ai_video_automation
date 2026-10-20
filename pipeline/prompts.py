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


RULES = """RULES:
- Photorealistic, cinematic, natural real-world motion and physics.
- Keep every character's face, fur, body, clothes and colors exactly the same for the whole clip.
- Do NOT add new characters or people in the foreground, text, captions, subtitles, logos or watermarks.
- Do NOT change outfits, morph faces, cut to another shot or change the location.
- Only the characters listed above speak, and only the dialogue given. No background music."""


def flow_prompt(scene: dict, cast: list[Character], from_image: bool = True, ctx: dict | None = None) -> str:
    """ctx: {"story": title, "part": n, "parts": 7, "part_title": ..., "scenes": 6} (optional)."""
    looks = _looks(scene, cast)
    ctx = ctx or {}
    spec = ["FORMAT: Vertical 9:16 portrait (1080x1920), 8 seconds, single continuous shot, photorealistic."]
    if ctx:
        spec.insert(0, f'STORY: "{ctx["story"]}" — Part {ctx["part"]}/{ctx["parts"]} "{ctx["part_title"]}", '
                       f'Scene {scene["id"]}/{ctx["scenes"]}.')
    spec.append("LANGUAGE: Hindi — all spoken words in natural Hindi (Indian accent). No English speech.")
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
    lines = [f'{d["speaker"]}: "{d["line"]}"' for d in scene.get("dialogue", []) if d.get("speaker") != "Narrator"]
    narr = [d["line"] for d in scene.get("dialogue", []) if d.get("speaker") == "Narrator"]
    if lines:
        parts.append("DIALOGUE (Hindi, natural acting, lip-sync):\n" + "\n".join(lines))
    elif narr:
        parts.append("No one speaks on screen (a narrator voice is added later). Show the emotion of: "
                     + " ".join(narr))
    if looks:
        parts.append("CHARACTERS (anthropomorphic animals with human bodies):\n" + looks)
    parts.append(RULES)
    return "\n\n".join(parts)
