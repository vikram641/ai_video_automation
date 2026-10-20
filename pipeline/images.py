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

import requests
from PIL import Image, ImageFilter

from .characters import Character
from .config import CFG, secret


class QuotaExceeded(RuntimeError):
    """Cloudflare ki daily free limit khatam (roz 00:00 UTC = 5:30 AM IST reset)."""


def build_prompt(scene: dict, cast: list[Character]) -> str:
    from .characters import find

    looks = []
    for name in scene.get("characters", []):
        c = find(cast, name)
        if c:
            looks.append(f"{c.name}: {c.look}.")
    return f"{CFG['style'].strip()}\n\nCharacters: {' '.join(looks)}\n\nScene: {scene['image_prompt']}"


def generate(scene: dict, cast: list[Character]) -> bytes:
    """Returns a 9:16 JPEG."""
    prompt = build_prompt(scene, cast)
    provider = CFG["models"]["image_provider"]
    if provider == "gemini":
        img = _gemini(prompt, scene, cast)
    elif provider == "cloudflare":
        img = _cloudflare(prompt, _scene_refs(scene, cast))
    else:
        raise ValueError(f"Unknown image_provider: {provider}")
    return _to_jpeg(to_vertical(img))


def _scene_refs(scene: dict, cast: list[Character]) -> list[tuple[Character, Path]]:
    from .characters import find

    refs = []
    for name in scene.get("characters", []):
        c = find(cast, name)
        if c and c.ref_images:
            refs.append((c, c.ref_images[0]))
    return refs[:4]  # FLUX.2 takes up to 4 input images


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
        created.append(c)
    return created


def _cloudflare(prompt: str, refs: list[tuple[Character, Path]]) -> Image.Image:
    account = secret("CLOUDFLARE_ACCOUNT_ID")
    url = f"https://api.cloudflare.com/client/v4/accounts/{account}/ai/run/{CFG['models']['cloudflare_image']}"
    if refs:
        mapping = "; ".join(f"{c.name} is the character in reference image {i + 1}" for i, (c, _) in enumerate(refs))
        prompt = f"{prompt}\n\n{mapping}. Keep their face, fur, outfit and colors exactly as in the reference images."
    files = {"prompt": (None, prompt[:4000]), "width": (None, "768"), "height": (None, "1344")}
    for i, (_, path) in enumerate(refs):
        ref = Image.open(path).convert("RGB")
        ref.thumbnail((512, 912))  # input tiles bhi bill hote hain → chhoti ref = kam neurons
        files[f"input_image_{i}"] = (f"ref{i}.jpg", _to_jpeg(ref), "image/jpeg")
    r = requests.post(url, headers={"Authorization": f"Bearer {secret('CLOUDFLARE_API_TOKEN')}"},
                      files=files, timeout=300)
    if r.status_code == 429 or "daily free allocation" in r.text:
        raise QuotaExceeded(r.text[:300])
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
