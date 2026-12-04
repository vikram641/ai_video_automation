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


def generate_object(o: dict, context: str, work: Path) -> dict:
    """o = {name, kind, description}. Returns {"ok": bool, "designs": [...], "previews": {...}, "error": str}."""
    from . import render

    name, kind = o["name"], o["kind"]
    attempts = int(cfg().get("attempts", 3))
    designs = int(cfg().get("designs", 1))
    feedback, prev, err = "", "", ""
    for k in range(attempts):
        try:
            r = gemini.generate(_prompt(name, kind, o.get("description", ""), context, designs, feedback, prev),
                                types.GenerateContentConfig(temperature=0.7 if k == 0 else 0.4))
            files = parse_files(r.text or "")
            if not files:
                raise ValueError("Gemini returned no code block with `export default`")
            library.discard(name)
            written = library.add_pending(name, files, replace=True)
            if not written:
                raise ValueError("no design with an `export` was written")
            prev = files[0][1]
            res = render.validate_pending(name, work / f"gen_{name}_{k}")
            if res["ok"]:
                new = library.approve(name, res["ok"])
                return {"ok": True, "designs": new, "previews": res["previews"], "error": ""}
            err = "\n".join(f"{d}: {e}" for d, e in res["errors"].items())
            feedback = err
            print(f"objgen: {name} attempt {k + 1}/{attempts} failed: {err[:300]}", flush=True)
        except Exception as e:  # noqa: BLE001
            traceback.print_exc()
            err = f"{type(e).__name__}: {e}"[:800]
            feedback = err
    library.discard(name)
    return {"ok": False, "designs": [], "previews": {}, "error": err}


def ensure_objects(script: dict, work: Path, notify: bool = True) -> dict:
    """Generate every missing object of this script. Returns {"made": [...], "failed": {name: error}}."""
    lib = library.sync()
    used = {sc.get("set") for sc in script.get("scenes", [])} | {p["name"] for sc in script.get("scenes", []) for p in sc.get("props", [])}
    todo = [o for o in script.get("new_objects", []) if o["name"] not in lib and o["name"] in used]
    out: dict = {"made": [], "failed": {}}
    if not todo or not cfg().get("enabled", True):
        return out
    t0 = time.time()
    if notify:
        tg.send(f"🧩 Gemini {len(todo)} naye 3D object bana raha hai: " + ", ".join(f"<b>{tg.esc(o['name'])}</b>" for o in todo))
    for o in todo:
        res = generate_object(o, f"{script.get('title', '')} — new {o['kind']} for a 3D stick-figure explainer short", work)
        if res["ok"]:
            out["made"].append(o["name"])
            if notify:
                for dsg, png in list(res["previews"].items())[:1]:
                    tg.send_photo(Path(png).read_bytes(), f"🧩 <b>{tg.esc(o['name'])}</b> ({o['kind']}) ✅ Gemini ne banaya")
        else:
            out["failed"][o["name"]] = res["error"]
            if notify:
                tg.send(f"⚠️ <b>{tg.esc(o['name'])}</b> {cfg().get('attempts', 3)} koshish mein nahi bana — fallback "
                        f"<b>{tg.esc(str(o.get('fallback')))}</b> lagega.\n<code>{tg.esc(res['error'])[:500]}</code>")
        shutil.rmtree(work / f"gen_{o['name']}", ignore_errors=True)
    print(f"objgen: {len(out['made'])} made, {len(out['failed'])} failed in {round((time.time() - t0) / 60, 1)} min", flush=True)
    library.sync()
    return out


def cleanup(names: list[str]) -> None:
    """Remove this video's temporary objects (folders + library.json/registry.ts entries). Nothing is kept."""
    for n in names:
        shutil.rmtree(library.OBJ_DIR / n, ignore_errors=True)
        library.discard(n)
    library.sync()
    library.write_pending_registry()
