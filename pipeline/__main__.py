"""CLI:
    python -m pipeline tick     # scheduler (GitHub Actions / launchd ise har ghante chalate hain)
    python -m pipeline demo     # bina API keys ke test reel banao (placeholder images + edge-tts)
    python -m pipeline instant  # /instant videos: jodo → preview → 1 ghante baad post (instant.yml)
    python -m pipeline shorts   # 3D news short runner: object checks + renders (shorts.yml)
"""
from __future__ import annotations

import sys


def demo() -> None:
    from PIL import Image, ImageDraw

    from . import characters, images, video
    from .config import WORK_DIR

    part = {
        "part": 1, "title": "Demo", "hook": "Shera ka tiffin kisne churaya?",
        "scenes": [
            {"id": 1, "characters": ["Shera"], "dialogue": [
                {"speaker": "Narrator", "line": "Dhoop mein kaam karte karte Shera thak gaya tha."},
                {"speaker": "Shera", "line": "Bas ek roti mil jaye, phir se lag jaunga kaam par."}]},
            {"id": 2, "characters": ["Tiger"], "dialogue": [
                {"speaker": "Tiger", "line": "भाई, तेरा टिफिन तो खाली है! किसने खाया?"}]},
            {"id": 3, "characters": [], "dialogue": []},
        ],
    }
    cast = characters.load_cast(None)
    media = WORK_DIR / "demo_media"
    media.mkdir(parents=True, exist_ok=True)
    imgs = {}
    for i, color in zip((1, 2, 3), ("#c97b2b", "#2b6cc9", "#4a9a52")):
        img = Image.new("RGB", (1024, 1024), color)
        ImageDraw.Draw(img).text((420, 500), f"SCENE {i}", fill="white")
        path = media / f"img_{i}.jpg"
        path.write_bytes(images._to_jpeg(images.to_vertical(img)))
        imgs[i] = path
    out = video.build_reel(part, 7, cast, imgs, {}, WORK_DIR / "demo_build", WORK_DIR / "demo.mp4")
    print(f"Demo reel: {out}")


def main() -> None:
    cmd = sys.argv[1] if len(sys.argv) > 1 else "tick"
    if cmd == "tick":
        from .tick import tick
        tick()
    elif cmd == "demo":
        demo()
    elif cmd == "instant":  # instant.yml: /instant wali videos jodo + 1 ghante baad post
        from .instant import run_all
        run_all()
    elif cmd == "shorts":
        from .shorts.flow import run_all as shorts_run
        shorts_run()
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
