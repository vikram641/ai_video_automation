"""Story photos: Gemini draws a realistic documentary-style photo for the shots that carry a `photo` prompt.

Used by flow.render_day (runner) right before the render; the photos only live in work/ + the temporary Remotion
public folder — nothing is stored in the repo. Provider order: shorts.photos.provider (gemini) → fallback (cloudflare,
free FLUX) → the shot simply has no photo.
"""
from __future__ import annotations

import io
import time
import traceback
from pathlib import Path

from PIL import Image

from ..config import CFG

STYLE = ("Photorealistic documentary photograph, natural lighting, sharp focus, shallow depth of field, high detail, "
         "landscape 4:3 composition. No text, no captions, no logos, no watermark, no cartoon, no illustration. "
         "No recognizable real people and no close-up faces. Subject: ")
SIZE = (1200, 900)


def cfg() -> dict:
    return (CFG.get("shorts") or {}).get("photos") or {}


def _gemini(prompt: str) -> Image.Image:
    from google.genai import types

    from .. import gemini

    cfg_kw = dict(response_modalities=["IMAGE"])
    try:
        conf = types.GenerateContentConfig(image_config=types.ImageConfig(aspect_ratio="4:3"), **cfg_kw)
    except Exception:  # noqa: BLE001  (older SDK without ImageConfig)
        conf = types.GenerateContentConfig(**cfg_kw)
    for attempt in range(2):
        try:
            with gemini.make_client(timeout=180_000) as client:
                resp = client.models.generate_content(model=CFG["models"]["gemini_image"], contents=prompt, config=conf)
            break
        except Exception as e:
            if attempt or "client has been closed" not in str(e).lower():
                raise
    for part in resp.candidates[0].content.parts:
        if part.inline_data and part.inline_data.data:
            return Image.open(io.BytesIO(part.inline_data.data))
    raise RuntimeError("Gemini returned no image (safety block?)")


def _cloudflare(prompt: str) -> Image.Image:
    from .. import images

    return images._cloudflare(prompt, [])  # noqa: SLF001


def _fit(img: Image.Image) -> Image.Image:
    """Centre-crop to 4:3 and resize → every card has the same shape."""
    img = img.convert("RGB")
    w, h = img.size
    tw = int(h * 4 / 3)
    if tw <= w:
        img = img.crop(((w - tw) // 2, 0, (w - tw) // 2 + tw, h))
    else:
        th = int(w * 3 / 4)
        img = img.crop((0, (h - th) // 2, w, (h - th) // 2 + th))
    return img.resize(SIZE, Image.LANCZOS)


def generate_photos(script: dict, work: Path) -> dict[int, Path]:
    """{scene id: jpg path} for the shots with a `photo` prompt (failed ones are simply missing)."""
    c = cfg()
    if not c.get("enabled", True):
        return {}
    todo = [(sc["id"], sc["photo"]) for sc in script.get("scenes", []) if sc.get("photo")][: int(c.get("count", 6))]
    out: dict[int, Path] = {}
    if not todo:
        return out
    folder = work / "photos"
    folder.mkdir(parents=True, exist_ok=True)
    providers = [c.get("provider", "gemini")] + ([c["fallback"]] if c.get("fallback") else [])
    t0 = time.time()
    for sid, prompt in todo:
        for prov in dict.fromkeys(providers):
            try:
                if prov not in {"gemini", "cloudflare"}:
                    raise ValueError(f"Unknown photo provider: {prov}")
                fn = _gemini if prov == "gemini" else _cloudflare
                img = fn(STYLE + prompt)
                path = folder / f"photo_{sid}.jpg"
                _fit(img).save(path, "JPEG", quality=90)
                out[sid] = path
                break
            except Exception as e:  # noqa: BLE001
                print(f"photos: scene {sid} {prov} failed: {str(e)[:200]}", flush=True)
                if "429" in str(e) or "RESOURCE_EXHAUSTED" in str(e):
                    traceback.print_exc()
    print(f"photos: {len(out)}/{len(todo)} made in {round(time.time() - t0)} s", flush=True)
    return out
