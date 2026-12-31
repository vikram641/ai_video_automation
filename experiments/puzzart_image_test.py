"""Run from repository root: python -m experiments.puzzart_image_test input.jpg --provider gemini"""
import argparse
import io
import time
from pathlib import Path

from PIL import Image, ImageOps
from pipeline.config import CFG
from pipeline.gemini import make_client

STYLES = {
    "anime": "Premium semi-realistic anime-inspired photo illustration, subtle fine linework, restrained soft cel shading, natural skin tones, rich but faithful colors, crisp details and realistic anatomy. Avoid generic anime faces, enlarged eyes, pointed chins or exaggerated hair.",
    "sketch": "Detailed graphite pencil drawing with fine strokes and paper texture.",
    "oil": "Fine art oil painting with rich pigments and textured brush strokes.",
    "watercolor": "Watercolor painting with translucent washes and delicate edges.",
}

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("image", type=Path)
    parser.add_argument("--provider", choices=["gemini", "cloudflare"], default="gemini")
    parser.add_argument("--style", choices=STYLES, default="anime")
    parser.add_argument("--output", type=Path, default=Path("puzzart-output.png"))
    args = parser.parse_args()
    if args.output.resolve() == args.image.resolve():
        parser.error("Output must not overwrite input")
    with Image.open(args.image) as source:
        image = ImageOps.exif_transpose(source).convert("RGB")
    prompt = (
        "EDIT the supplied photograph, do not recreate or redesign it. Treat it as the exact composition and geometry reference. Preserve facial structure, nose, jaw, hairstyle, skin tone, expression, sunglasses, body proportions, "
        "pose, hand positions, clothing patterns and colors, objects, camera angle, framing and background layout. Preserve natural lighting and original color relationships. "
        "Apply only a restrained artistic surface treatment to the entire image; keep photographic likeness as the highest priority. Do not crop, zoom, reposition, beautify or invent details. Do not add text, frames, puzzle lines "
        "or extra objects. Return one complete artwork. "
        + STYLES[args.style]
    )
    start = time.monotonic()
    if args.provider == "gemini":
        from google.genai import types
        model = CFG["models"]["gemini_image"]
        with make_client() as client:
            response = client.models.generate_content(
                model=model, contents=[image, prompt],
                config=types.GenerateContentConfig(response_modalities=["IMAGE"]),
            )
        result = None
        for candidate in response.candidates or []:
            for part in (candidate.content.parts if candidate.content else []) or []:
                data = part.inline_data
                if data and data.data and (data.mime_type or "").startswith("image/"):
                    result = Image.open(io.BytesIO(data.data))
                    break
            if result is not None:
                break
        if result is None:
            raise RuntimeError("Gemini returned no image; check model access, billing or safety response")
    else:
        from pipeline.images import _cloudflare
        model = CFG["models"]["cloudflare_image"]
        result = _cloudflare(prompt, [("Original photograph to transform", args.image)])
    result.load()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    result.save(args.output, format="PNG")
    print(f"Provider: {args.provider}; model: {model}; elapsed: {time.monotonic()-start:.1f}s")
    print(f"Input: {image.size}; output: {result.size}; saved: {args.output}")
    print("Inspect visible watermark, identity and composition manually.")

if __name__ == "__main__":
    main()
