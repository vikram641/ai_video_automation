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


RULES = """Rules:
- Photorealistic, cinematic, natural real-world motion and physics.
- Keep every character's face, fur, body, clothes and colors exactly the same for the whole clip.
- Do NOT add new characters or people in the foreground, text, captions, subtitles, logos or watermarks.
- Do NOT change outfits, morph faces, cut to another shot or change the location.
- Only the characters listed above speak, and only the dialogue given. No background music."""


def flow_prompt(scene: dict, cast: list[Character], from_image: bool = True) -> str:
    looks = _looks(scene, cast)
    if from_image:
        head = ("Animate the provided image. Vertical 9:16, 8 seconds. Start exactly from this frame — "
                "same characters, same outfits, same lighting, same location.")
        body = f"Action and camera: {scene['video_prompt']}"
    else:
        head = "Vertical 9:16, 8 seconds, photorealistic cinematic shot."
        body = (f"Scene: {soften(scene['image_prompt']).split(chr(10))[0]}\n"
                f"Action and camera: {scene['video_prompt']}")
    parts = [head, body]
    lines = [f'{d["speaker"]}: "{d["line"]}"' for d in scene.get("dialogue", []) if d.get("speaker") != "Narrator"]
    narr = [d["line"] for d in scene.get("dialogue", []) if d.get("speaker") == "Narrator"]
    if lines:
        parts.append("Dialogue (spoken in Hindi, natural acting, with lip-sync):\n" + "\n".join(lines))
    elif narr:
        parts.append("No one speaks on screen (a narrator voice is added later). Show the emotion of: "
                     + " ".join(narr))
    if looks:
        parts.append("Characters (anthropomorphic animals with human bodies):\n" + looks)
    parts.append(RULES)
    return "\n\n".join(parts)
