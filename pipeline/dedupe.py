"""Video fingerprints: two tiny grayscale frames (at 1.5 s and 4 s). Same clip sent twice — even re-compressed by
Telegram or renamed — gives nearly the same fingerprint, so it can be caught before it lands on a second CLIP number."""
from __future__ import annotations

import subprocess
from pathlib import Path

W, H = 8, 14
THRESHOLD = 8.0  # mean abs pixel difference; same clip ≈ 1, different clips ≈ 25+


def signature(path: Path) -> list[int]:
    out: list[int] = []
    for t in ("1.5", "4"):
        raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", t, "-i", str(path), "-frames:v", "1",
                              "-vf", f"scale={W}:{H},format=gray", "-f", "rawvideo", "-"], capture_output=True).stdout
        out += list(raw[: W * H]) + [0] * max(0, W * H - len(raw))
    return out


def distance(a: list[int], b: list[int]) -> float:
    if not a or not b or len(a) != len(b):
        return 999.0
    return sum(abs(x - y) for x, y in zip(a, b)) / len(a)


def find_duplicate(sig: list[int], known: dict[str, list[int]]) -> str | None:
    """known = {CLIP number: signature}. Returns the number whose clip this already is, if any."""
    for no, other in known.items():
        if distance(sig, other) < THRESHOLD:
            return no
    return None
