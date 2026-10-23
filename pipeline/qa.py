"""Reel quality gate — preview tabhi jaata hai jab ye saare checks pass hon:
- har scene ki clip maujood
- part ke andar koi do clips ek jaisi nahi (frame fingerprint)
- final reel: video aur audio ki length barabar (freeze-after-cut wala bug)
- kahin lamba freeze ya lamba kaala screen nahi
Kuch bhi fail → preview nahi, bot saaf batata hai kya galat hai."""
from __future__ import annotations

import re
import subprocess
from pathlib import Path

from . import dedupe

MAX_FREEZE = 1.5   # sec — isse lamba ruka hua frame = galti
MAX_BLACK = 1.0    # sec — fade-black transition ~0.5–0.9 hota hai


def _stream_duration(path: Path, kind: str) -> float:
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", f"{kind}:0", "-show_entries", "stream=duration",
                          "-of", "csv=p=0", str(path)], capture_output=True, text=True).stdout.strip()
    try:
        return float(out)
    except ValueError:
        return 0.0


def _detect(path: Path, vf: str, key: str) -> list[float]:
    log = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(path), "-vf", vf, "-an", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    return [float(x) for x in re.findall(rf"{key}:\s*([0-9.]+)", log)]


def check(final: Path, clips: dict[int, Path], scene_ids: list[int], registered: set[int] | None = None) -> list[str]:
    """clips = downloaded clip files (fingerprint ke liye); registered = state mein jo clips lagi hain."""
    problems: list[str] = []
    have = registered if registered is not None else set(clips)
    missing = [sid for sid in scene_ids if sid not in have]
    if missing:
        problems.append(f"Clip missing: scene {', '.join(map(str, missing))}")

    sigs = {sid: dedupe.signature(p) for sid, p in clips.items()}
    ids = sorted(sigs)
    for i, a in enumerate(ids):
        for b in ids[i + 1:]:
            if dedupe.distance(sigs[a], sigs[b]) < dedupe.THRESHOLD:
                problems.append(f"Clip {a} aur Clip {b} ek hi video hain (duplicate)")

    v, a = _stream_duration(final, "v"), _stream_duration(final, "a")
    if v and a and abs(v - a) > 0.3:
        problems.append(f"Video {v:.1f}s aur audio {a:.1f}s ki length alag — video beech mein ruk jayegi")
    freezes = _detect(final, "freezedetect=n=0.003:d=1", "freeze_duration")
    starts = _detect(final, "freezedetect=n=0.003:d=1", "freeze_start")
    if len(starts) > len(freezes) and v:  # freeze jo reel ke end tak chale uska freeze_end/duration log nahi hota
        freezes.append(v - starts[-1])
    freezes = [d for d in freezes if d > MAX_FREEZE]
    if freezes:
        problems.append(f"Video {len(freezes)} jagah ruk rahi hai (sabse lamba {max(freezes):.1f}s)")
    blacks = [d for d in _detect(final, f"blackdetect=d={MAX_BLACK}:pix_th=0.10", "black_duration") if d > MAX_BLACK]
    if blacks:
        problems.append(f"{len(blacks)} jagah {max(blacks):.1f}s tak kaala screen")
    return problems
