"""Video fingerprints: tiny grayscale frames at 1.5 / 4 / 6.5 / 9 s. Same clip sent twice — even re-compressed by
Telegram or renamed — gives nearly the same fingerprint, so it can be caught before it lands on a second CLIP number.
Duplicate = EVERY frame matches: Flow clips made from the same start image look alike early on and only differ later
(2026-10-25: instant clip 5 was dropped as a copy of clip 3 when only 1.5 s + 4 s were compared)."""
from __future__ import annotations

import subprocess
from pathlib import Path

W, H = 8, 14
THRESHOLD = 4.0  # mean abs pixel difference per frame; same clip ≈ 1, same-start-image Flow clips ≈ 10
TIMES = ("1.5", "4", "6.5", "9")


def signature(path: Path) -> list[int]:
    out: list[int] = []
    for t in TIMES:
        raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", t, "-i", str(path), "-frames:v", "1",
                              "-vf", f"scale={W}:{H},format=gray", "-f", "rawvideo", "-"], capture_output=True).stdout
        out += list(raw[: W * H]) + [0] * max(0, W * H - len(raw))
    return out


def distance(a: list[int], b: list[int]) -> float:
    """Worst per-frame difference. Older stored signatures have only the first 2 frames → compare what both have."""
    n = min(len(a), len(b)) // (W * H)
    if not n:
        return 999.0
    return max(sum(abs(x - y) for x, y in zip(a[i * W * H:(i + 1) * W * H], b[i * W * H:(i + 1) * W * H])) / (W * H)
               for i in range(n))


def find_duplicate(sig: list[int], known: dict[str, list[int]]) -> str | None:
    """known = {CLIP number: signature}. Returns the number whose clip this already is, if any."""
    for no, other in known.items():
        if distance(sig, other) < THRESHOLD:
            return no
    return None
