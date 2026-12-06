"""Gemini writes the NEW 3D objects of every video itself (no Claude prompt / Telegram round-trip).

For each object the script declared but the library doesn't have:
    Gemini writes the .tsx  →  static check + syntax + real Remotion still (render.validate_pending)
    errors → the code + error go back to Gemini (up to `object_gen.attempts` tries)
    good   → written to video3d/src/objects/<name>/ ONLY for this render (library.approve is the mechanism the renderer
             needs), preview photo to Telegram
After the video is rendered `cleanup(names)` deletes them again — nothing of a video is stored or committed.
Runs on the runner (needs Node + Chrome). Objects that never pass keep their `fallback` (render.substitute).
"""
from __future__ import annotations

import re
import shutil
import time
import traceback
from pathlib import Path

from google.genai import types

from .. import gemini
from .. import telegram as tg
from ..config import CFG
from . import library

FENCE = re.compile(r"```(?:tsx|ts|jsx|js|javascript|typescript)?\s*\n(.*?)```", re.S)


def cfg() -> dict:
    return (CFG.get("shorts") or {}).get("object_gen") or {}


def parse_files(text: str) -> list[tuple[str, str]]:
    """Gemini reply → [(name, source)]: every fenced block (or the whole text) that has an `export default`."""
    blocks = [b.strip() for b in FENCE.findall(text)] or [text.strip()]
    return [(f"v{i + 1}.tsx", b) for i, b in enumerate(b for b in blocks if "export default" in b or "export const meta" in b)]


def _prompt(name: str, kind: str, description: str, context: str, designs: int, feedback: str, prev: str) -> str:
    p = library.prompt_text(name, kind, description, context, n_designs=designs)
    p += ("\n\nIMPORTANT: output ONLY ```tsx code blocks (one per design), no prose. The code is compiled and rendered "
          "automatically; it must work on the first try: import ONLY from 'react', 'three' and '../../kit'; use only "
          "components/helpers listed above with exactly those prop names; never `new` a three.js object per frame; "
          "no text longer than a few words. Make it look rich and specific to the description (props, details, colour "
          "accents, a bit of `t` animation) — it must read clearly in a vertical 9:16 frame.")
    if feedback:
        p += (f"\n\nYOUR PREVIOUS ATTEMPT FAILED. Error:\n{feedback[:1500]}\n\nPrevious code:\n```tsx\n{prev[:14000]}\n```\n"
              "Fix the error and return the complete corrected file(s).")
    return p


def _write_code(o: dict, context: str, designs: int, feedback: str, prev: str, k: int) -> tuple[list[tuple[str, str]], str]:
    """One Gemini call → ([(file, source)], error)."""
    try:
        r = gemini.generate(_prompt(o["name"], o["kind"], o.get("description", ""), context, designs, feedback, prev),
                            types.GenerateContentConfig(temperature=0.7 if k == 0 else 0.4))
        files = parse_files(r.text or "")
        return (files, "") if files else ([], "Gemini returned no code block with `export default`")
    except Exception as e:  # noqa: BLE001
        traceback.print_exc()
        return [], f"{type(e).__name__}: {e}"[:800]


def ensure_objects(script: dict, work: Path, notify: bool = True) -> dict:
    """Generate every missing object of this script. Returns {"made": [...], "failed": {name: error}}.

    Rounds (≤ attempts): Gemini writes all open objects IN PARALLEL → ONE Remotion bundle + a still per design checks
    them all → good ones are approved, bad ones go to the next round with their error. A time budget
    (object_gen.max_minutes) stops the loop so the video render always gets its time."""
    from concurrent.futures import ThreadPoolExecutor

    from . import render

    lib = library.sync()
    used = {sc.get("set") for sc in script.get("scenes", [])} | {p["name"] for sc in script.get("scenes", []) for p in sc.get("props", [])}
    todo = [o for o in script.get("new_objects", []) if o["name"] not in lib and o["name"] in used]
    out: dict = {"made": [], "failed": {}}
    if not todo or not cfg().get("enabled", True):
        return out
    attempts, designs = int(cfg().get("attempts", 3)), int(cfg().get("designs", 1))
    budget = float(cfg().get("max_minutes", 25)) * 60
    context = f"{script.get('title', '')} — new object for a 3D stick-figure explainer short"
    t0 = time.time()
    if notify:
        tg.send(f"🧩 Gemini {len(todo)} naye 3D object bana raha hai: " + ", ".join(f"<b>{tg.esc(o['name'])}</b>" for o in todo))
    open_ = {o["name"]: o for o in todo}
    feedback: dict[str, str] = {}
    prev: dict[str, str] = {}
    for k in range(attempts):
        if not open_ or (k > 0 and time.time() - t0 > budget):
            break
        names = list(open_)
        with ThreadPoolExecutor(max_workers=3) as ex:
            written = list(ex.map(lambda n: _write_code(open_[n], context, designs, feedback.get(n, ""), prev.get(n, ""), k), names))
        ready: list[str] = []
        for n, (files, err) in zip(names, written):
            if not files:
                out["failed"][n] = err
                feedback[n] = err
                continue
            library.discard(n)
            if library.add_pending(n, files, replace=True):
                prev[n] = files[0][1]
                ready.append(n)
            else:
                out["failed"][n] = feedback[n] = "no design with an `export` was written"
        res = render.validate_many(ready, work / f"round{k}") if ready else {}
        for n in ready:
            r = res.get(n) or {"ok": [], "errors": {"all": "no result"}, "previews": {}}
            if r["ok"]:
                library.approve(n, r["ok"])
                out["made"].append(n)
                out["failed"].pop(n, None)
                open_.pop(n, None)
                if notify:
                    for _d, png in list(r["previews"].items())[:1]:
                        tg.send_photo(Path(png).read_bytes(), f"🧩 <b>{tg.esc(n)}</b> ({open_.get(n, {}).get('kind') or next((o['kind'] for o in todo if o['name'] == n), '')}) ✅ Gemini ne banaya")
            else:
                err = "\n".join(f"{d}: {e}" for d, e in r["errors"].items())
                out["failed"][n] = feedback[n] = err
                library.discard(n)
                print(f"objgen: {n} round {k + 1}/{attempts} failed: {err[:300]}", flush=True)
        print(f"objgen: round {k + 1} done — {len(out['made'])}/{len(todo)} ok, {round((time.time() - t0) / 60, 1)} min", flush=True)
    for n in open_:
        library.discard(n)
    if notify:
        for n in open_:
            fb = next((o.get("fallback") for o in todo if o["name"] == n), None)
            tg.send(f"⚠️ <b>{tg.esc(n)}</b> nahi bana — fallback <b>{tg.esc(str(fb))}</b> lagega.\n<code>{tg.esc(out['failed'].get(n, ''))[:400]}</code>")
    print(f"objgen: {len(out['made'])} made, {len(open_)} failed in {round((time.time() - t0) / 60, 1)} min", flush=True)
    library.sync()
    return out


def cleanup(names: list[str]) -> None:
    """Remove this video's temporary objects (folders + library.json/registry.ts entries). Nothing is kept."""
    for n in names:
        shutil.rmtree(library.OBJ_DIR / n, ignore_errors=True)
        library.discard(n)
    library.sync()
    library.write_pending_registry()
