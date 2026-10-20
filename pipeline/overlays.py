"""Text overlays (captions, part title, hook, watermark) rendered as transparent PNGs with
Pillow + raqm, so Devanagari shaping is correct no matter how ffmpeg was built."""
from __future__ import annotations

import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from .config import ASSETS_DIR, CFG

DEVANAGARI = re.compile(r"[ऀ-ॿ]")
PAD = 24


@dataclass
class Overlay:
    png: Path
    x: int
    y: int
    start: float
    end: float


@lru_cache(maxsize=None)
def _font(devanagari: bool, size: int) -> ImageFont.FreeTypeFont:
    name = "NotoSansDevanagari.ttf" if devanagari else "NotoSans.ttf"
    font = ImageFont.truetype(str(ASSETS_DIR / "fonts" / name), size, layout_engine=ImageFont.Layout.RAQM)
    font.set_variation_by_name("Bold")
    return font


def _wrap(text: str, font: ImageFont.FreeTypeFont, max_width: int) -> list[str]:
    lines, cur = [], ""
    for word in text.split():
        trial = f"{cur} {word}".strip()
        if cur and font.getlength(trial) > max_width:
            lines.append(cur)
            cur = word
        else:
            cur = trial
    return lines + ([cur] if cur else [])


def render(text: str, out: Path, size: int, color: str = "white", box: str | None = None,
           stroke: int = 6) -> tuple[Path, int, int]:
    """Render centered multi-line text → tight RGBA PNG. Returns (path, width, height)."""
    W = CFG["video"]["width"]
    font = _font(bool(DEVANAGARI.search(text)), size)
    lines = _wrap(text, font, W - 160)
    spacing = int(size * 0.25)
    dummy = ImageDraw.Draw(Image.new("RGBA", (1, 1)))
    boxes = [dummy.textbbox((0, 0), ln, font=font, stroke_width=stroke) for ln in lines]
    widths = [b[2] - b[0] for b in boxes]
    line_h = max(b[3] - b[1] for b in boxes)
    w = max(widths) + PAD * 2
    h = line_h * len(lines) + spacing * (len(lines) - 1) + PAD * 2
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    if box:
        draw.rounded_rectangle((0, 0, w - 1, h - 1), radius=18, fill=box)
    y = PAD
    for ln, b, lw in zip(lines, boxes, widths):
        draw.text(((w - lw) // 2 - b[0], y - b[1]), ln, font=font, fill=color,
                  stroke_width=stroke, stroke_fill="black")
        y += line_h + spacing
    img.save(out)
    return out, w, h


def centered(text: str, out: Path, size: int, y: int, start: float, end: float, **kw) -> Overlay:
    png, w, _ = render(text, out, size, **kw)
    return Overlay(png, (CFG["video"]["width"] - w) // 2, y, start, end)


def top_right(text: str, out: Path, size: int, start: float, end: float) -> Overlay:
    png, w, _ = render(text, out, size, color=(255, 255, 255, 170), stroke=2)
    return Overlay(png, CFG["video"]["width"] - w - 30, 120, start, end)
