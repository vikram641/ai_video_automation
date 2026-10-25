"""Scene image generation.

cloudflare (free): FLUX.2 Klein on Workers AI — native vertical output, character reference
                   images attached → good consistency for free.
gemini (paid):     Gemini image model with reference images.

Every character needs a reference image (characters/<slug>/ref_front.png). If one is missing,
ensure_refs() generates it from the character.yaml look and saves it into the repo.
"""
from __future__ import annotations

import base64
import io

from pathlib import Path

import requests
from PIL import Image, ImageFilter

from .characters import Character
from .config import CFG, secret


class QuotaExceeded(RuntimeError):
    """Cloudflare ki daily free limit khatam (roz 00:00 UTC = 5:30 AM IST reset)."""


def setting_text(scene: dict, setting: dict | None) -> str:
    """setting = {"locations": {...}, "time_weather": "...", "props": {...}} from the story/part."""
    if not setting:
        return ""
    loc = (setting.get("locations") or {}).get(scene.get("location", ""), "")
    tw = setting.get("time_weather", "")
    out = []
    if loc:
        out.append(f"Location (must look exactly the same in every scene): {loc}")
    if tw:
        out.append(f"Time and weather: {tw}")
    props = setting.get("props") or {}
    seen = [f"{k} — {props[k]}" for k in scene.get("props") or [] if k in props]
    if seen:
        out.append("Props (must look exactly the same in every scene): " + "; ".join(seen))
    return "\n".join(out)


def build_prompt(scene: dict, cast: list[Character], setting: dict | None = None) -> str:
    from .characters import find

    looks = []
    for name in scene.get("characters", []):
        c = find(cast, name)
        if c:
            looks.append(f"{c.name}: {c.look}.")
    where = setting_text(scene, setting)
    names = [n for n in scene.get("characters", []) if find(cast, n)]
    on_screen = (f"ON SCREEN (exactly): {', '.join(names)} — no other animal characters; any humans only small "
                 "in the background." if names else "ON SCREEN: no main characters, only the setting.")
    parts = [CFG["style"].strip(), f"SHOT: {scene['image_prompt']}", on_screen]
    if scene.get("emotion"):
        parts.append(f"EMOTION: {scene['emotion']}, clearly visible on the faces.")
    if looks:
        parts.append("CHARACTERS: " + " ".join(looks))
    if where:
        parts.append(where)
    # "subtitles" shabd prompt mein ho to model khud text/bubble bana deta hai (Flow chat 2026-10-24)
    parts.append("COMPOSITION: vertical 9:16, faces and action in the upper two-thirds, plain ground or floor in "
                 "the bottom quarter. Physically correct: everyone stands or sits on the floor inside the place, "
                 "seats face forward the way they really do, nothing floating.")
    parts.append("AVOID: speech bubbles, thought bubbles, subtitles, captions, comic panels, watermarks, logos or "
                 "random text (names on helmets/boards are fine), extra limbs, duplicated characters, cartoon style.")
    return "\n\n".join(parts)


class ContentFlagged(RuntimeError):
    """Image model's safety filter rejected every attempt for this scene."""


_SOFTEN = [
    (r"\b(intense |deep )?romantic tension\b", "warm, shy, respectful smile"),
    (r"\b(intimate|sensual|seductive|passionate|sexy)\b", "gentle"),
    (r"\bextreme close-up\b|\bclose-up( two-shot)?\b", "medium shot"),
    (r"\b(drenched|soaking wet|wet body)\b", "in a raincoat"),
    (r"\blip[- ]to[- ]lip kiss(es|ing)?\b", "forehead kiss"),
    (r"\bon the lips\b", "on the forehead"),
    (r"\bstanding over\b", "standing beside"),
    (r"\b(blood|bloody|gore|weapon|gun|knife)\b", ""),
]
_SAFE_SUFFIX = ("\n\nWholesome, family-friendly scene; everyone fully and modestly clothed; "
                "no intimacy, no violence.")


def soften(prompt: str) -> str:
    import re
    for pat, rep in _SOFTEN:
        prompt = re.sub(pat, rep, prompt, flags=re.IGNORECASE)
    return prompt + _SAFE_SUFFIX


def generate(scene: dict, cast: list[Character], setting: dict | None = None,
             bg_ref: Path | None = None) -> bytes:
    """Returns a 9:16 JPEG. Safety-filter rejections are retried with softer wording,
    then without reference images; ContentFlagged if nothing works."""
    prompt = build_prompt(scene, cast, setting)
    provider = CFG["models"]["image_provider"]
    if provider == "gemini":
        return _to_jpeg(to_vertical(_gemini(prompt, scene, cast)))
    if provider != "cloudflare":
        raise ValueError(f"Unknown image_provider: {provider}")
    refs = _scene_refs(scene, cast)
    if bg_ref and Path(bg_ref).exists():
        refs = refs[:3] + [(BG_LABEL, Path(bg_ref))]
    attempts = [(prompt, refs), (soften(prompt), refs), (soften(prompt), [])]
    for p, r in attempts:
        try:
            return _to_jpeg(to_vertical(_cloudflare(p, r)))
        except ContentFlagged:
            continue
    raise ContentFlagged(f"scene {scene.get('id')}")


BG_LABEL = ("ONLY the location/background reference — keep the same place, layout, colors, lighting and "
            "weather, but do NOT copy the people or their poses from it")


def _scene_refs(scene: dict, cast: list[Character]) -> list[tuple[str, Path]]:
    """[(what this reference image is, path)] — FLUX.2 takes up to 4 input images."""
    from .characters import find

    refs = []
    for name in scene.get("characters", []):
        c = find(cast, name)
        if c and c.ref_images:
            refs.append((f"{c.name} (keep face, fur, outfit and colors exactly)", c.ref_images[0]))
    return refs[:4]


def ensure_refs(cast: list[Character]) -> list[Character]:
    """Generate + save a reference image for every character that has none. Returns the new ones."""
    created = []
    for c in cast:
        if c.ref_images:
            continue
        prompt = (f"{CFG['style'].strip()}\n\nFull-body character reference photo of {c.name}: {c.look}. "
                  "Standing, facing the camera, neutral friendly expression, plain softly lit background.")
        path = c.ref_images_dir / "ref_front.png"
        to_vertical(_cloudflare(prompt, []) if CFG["models"]["image_provider"] == "cloudflare"
                    else _gemini(prompt, {"characters": []}, [])).save(path)
        c.ref_images = [path]
        from .config import CHARACTERS_DIR
        glob_ref = CHARACTERS_DIR / c.slug / "ref_front.png"
        if glob_ref.parent.exists() and not any(glob_ref.parent.glob("ref*")):
            import shutil
            shutil.copy(path, glob_ref)
        created.append(c)
    return created


def _cloudflare(prompt: str, refs: list[tuple[str, Path]]) -> Image.Image:
    account = secret("CLOUDFLARE_ACCOUNT_ID")
    url = f"https://api.cloudflare.com/client/v4/accounts/{account}/ai/run/{CFG['models']['cloudflare_image']}"
    if refs:
        mapping = "\n".join(f"Reference image {i + 1}: {label}" for i, (label, _) in enumerate(refs))
        prompt = f"{prompt}\n\n{mapping}"
    files = {"prompt": (None, prompt[:4000]), "width": (None, "768"), "height": (None, "1344")}
    for i, (_, path) in enumerate(refs):
        ref = Image.open(path).convert("RGB")
        ref.thumbnail((512, 912))  # input tiles bhi bill hote hain → chhoti ref = kam neurons
        files[f"input_image_{i}"] = (f"ref{i}.jpg", _to_jpeg(ref), "image/jpeg")
    r = requests.post(url, headers={"Authorization": f"Bearer {secret('CLOUDFLARE_API_TOKEN')}"},
                      files=files, timeout=300)
    if r.status_code == 429 or "daily free allocation" in r.text:
        raise QuotaExceeded(r.text[:300])
    if "flagged" in r.text.lower():
        raise ContentFlagged(r.text[:300])
    if r.status_code != 200:
        raise RuntimeError(f"Cloudflare image error {r.status_code}: {r.text[:500]}")
    if "json" in r.headers.get("content-type", ""):
        return Image.open(io.BytesIO(base64.b64decode(r.json()["result"]["image"])))
    return Image.open(io.BytesIO(r.content))


def _gemini(prompt: str, scene: dict, cast: list[Character]) -> Image.Image:
    from google import genai
    from google.genai import types

    from .characters import find

    refs: list = []
    for name in scene.get("characters", []):
        c = find(cast, name)
        if c and c.ref_images:
            refs.append(Image.open(c.ref_images[0]))
            prompt += f"\nKeep {c.name} looking exactly like the attached reference image of {c.name}."
    client = genai.Client(api_key=secret("GEMINI_API_KEY"))
    resp = client.models.generate_content(
        model=CFG["models"]["gemini_image"],
        contents=[*refs, prompt],
        config=types.GenerateContentConfig(
            response_modalities=["IMAGE"],
            image_config=types.ImageConfig(aspect_ratio="9:16"),
        ),
    )
    for part in resp.candidates[0].content.parts:
        if part.inline_data and part.inline_data.data:
            return Image.open(io.BytesIO(part.inline_data.data))
    raise RuntimeError("Gemini ne image nahi di (safety block ho sakta hai) — /redoscene try karo")


def to_vertical(img: Image.Image) -> Image.Image:
    """Fit any image into 1080x1920; non-vertical images get a blurred fill background."""
    W, H = CFG["video"]["width"], CFG["video"]["height"]
    img = img.convert("RGB")
    if abs(img.width / img.height - W / H) < 0.02:
        return img.resize((W, H), Image.LANCZOS)
    scale = max(W / img.width, H / img.height)
    bg = img.resize((int(img.width * scale) + 1, int(img.height * scale) + 1), Image.LANCZOS)
    left, top = (bg.width - W) // 2, (bg.height - H) // 2
    bg = bg.crop((left, top, left + W, top + H)).filter(ImageFilter.GaussianBlur(40))
    fg_scale = min(W / img.width, H / img.height)
    fg = img.resize((int(img.width * fg_scale), int(img.height * fg_scale)), Image.LANCZOS)
    bg.paste(fg, ((W - fg.width) // 2, (H - fg.height) // 2))
    return bg


def _to_jpeg(img: Image.Image) -> bytes:
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=92)
    return buf.getvalue()
