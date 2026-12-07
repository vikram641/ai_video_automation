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

import json
import re
import shutil
import time
import traceback
from pathlib import Path

from google.genai import types

from .. import gemini
from ..llm import router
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
          "accents, a bit of `t` animation) — it must read clearly in a vertical 9:16 frame. Keep the centre of the frame "
          "clear for the characters. NEVER put large transparent / glowing spheres, discs or light cones in front of "
          "screens, signs or the centre (they wash out the text): lights are small fixtures above or behind, screens "
          "stay fully readable. Screen/sign text must fit the story (no 'BREAKING NEWS' unless the story is news).")
    if feedback:
        p += (f"\n\nYOUR PREVIOUS ATTEMPT FAILED. Error:\n{feedback[:1500]}\n\nPrevious code:\n```tsx\n{prev[:14000]}\n```\n"
              "Fix the error and return the complete corrected file(s).")
    return p


REVIEW_PROMPT = """You are the art director of a 3D stick-figure explainer channel. The image is a preview of ONE new 3D {kind}
called "{name}" that must look like this brief:

{description}

In the preview two flat 2D cartoon characters stand in the centre front; props sit behind them to the side. Check, as the
viewer of a vertical 9:16 video would:
1. Does it clearly show the brief (recognisable, specific, detailed enough — not an empty box or a toy)?
2. Do any pieces overlap each other, float in the air, clip through the floor, or block the characters / the centre?
3. Is any text unreadable, cut off or irrelevant to the brief? Are colours muddy or the whole image too dark/empty?
Answer ONLY JSON: {{"score": 1-10, "problems": ["concrete, fixable problem described in terms of the code (what to move/resize/add/remove)"]}}
Score 8+ = good enough to use."""


def review(png: Path, o: dict) -> tuple[int, list[str]]:
    """Gemini looks at the rendered preview and scores it. Failure to review never blocks the object (returns 10)."""
    try:
        from google.genai import types as T

        part = T.Part.from_bytes(data=Path(png).read_bytes(), mime_type="image/png")
        r = gemini.generate([part, REVIEW_PROMPT.format(kind=o.get("kind", "prop"), name=o["name"], description=o.get("description", ""))],
                            T.GenerateContentConfig(response_mime_type="application/json", temperature=0.2))
        d = json.loads(r.text[r.text.find("{"): r.text.rfind("}") + 1])
        return int(d.get("score", 10)), [str(x) for x in (d.get("problems") or [])][:5]
    except Exception as e:  # noqa: BLE001
        print(f"objgen: review skipped ({str(e)[:120]})", flush=True)
        return 10, []


def _validate_code_response(text: str) -> None:
    if not parse_files(text or ""):
        raise ValueError("No usable TSX code returned")


def _write_code(o: dict, context: str, designs: int, feedback: str, prev: str, k: int) -> tuple[list[tuple[str, str]], str]:
    """One Gemini call → ([(file, source)], error)."""
    try:
        r = router.generate("object_generation", _prompt(o["name"], o["kind"], o.get("description", ""), context, designs, feedback, prev),
                            types.GenerateContentConfig(temperature=0.7 if k == 0 else 0.4),
                            validate=_validate_code_response)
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
    keep_best: dict[str, tuple[int, list]] = {}
    files_of = lambda n: list(prev_files.get(n, []))  # noqa: E731
    prev_files: dict[str, list] = {}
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
                prev_files[n] = files
                ready.append(n)
            else:
                out["failed"][n] = feedback[n] = "no design with an `export` was written"
        res = render.validate_many(ready, work / f"round{k}") if ready else {}
        for n in ready:
            r = res.get(n) or {"ok": [], "errors": {"all": "no result"}, "previews": {}}
            if r["ok"] and cfg().get("review", True) and k < attempts - 1 and time.time() - t0 < budget:
                png = next(iter(r["previews"].values()), None)
                score, problems = review(png, open_[n]) if png else (10, [])
                print(f"objgen: {n} review {score}/10 {problems}", flush=True)
                if score < int(cfg().get("min_score", 7)) and problems:  # looks wrong → another round with the critique
                    out["failed"][n] = feedback[n] = "VISUAL REVIEW (score %d/10) — fix these: " % score + "; ".join(problems)
                    keep_best[n] = (score, files_of(n))
                    library.discard(n)
                    print(f"objgen: {n} sent back for fixes", flush=True)
                    continue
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
    for n in list(open_):  # a later attempt broke it, but an earlier version rendered fine (just scored low) → use that one
        if n in keep_best and keep_best[n][1]:
            try:
                library.discard(n)
                if library.add_pending(n, keep_best[n][1], replace=True):
                    rr = render.validate_many([n], work / f"best_{n}").get(n) or {}
                    if rr.get("ok"):
                        library.approve(n, rr["ok"])
                        out["made"].append(n)
                        out["failed"].pop(n, None)
                        open_.pop(n, None)
                        print(f"objgen: {n} → best earlier version used (score {keep_best[n][0]})", flush=True)
            except Exception:  # noqa: BLE001
                traceback.print_exc()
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
