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

import hashlib
import json
import os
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


def _cache_path(o: dict) -> Path:
    key = hashlib.sha256(json.dumps(["qa-v5-cinematic", o, cfg().get("min_score", 8), cfg().get("designs", 1)], sort_keys=True).encode()).hexdigest()
    return Path(os.environ.get("SHORTS_OBJECT_CACHE", "state/shorts/object_cache")) / (key + ".json")


def _restore_cached(o: dict) -> bool:
    path = _cache_path(o)
    try:
        files = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(files, list) or not files or any(not isinstance(row, list) or len(row) != 2 or not all(isinstance(v, str) for v in row) for row in files) or any(not re.fullmatch(r"v[0-9]+\.tsx", n) or library.check_code(code) for n, code in files):
            return False
        library.discard(o["name"])
        return bool(library.add_pending(o["name"], files, replace=True))
    except (OSError, ValueError, TypeError):
        return False


def _save_cached(o: dict, files: list) -> None:
    if not files:
        return
    path = _cache_path(o)
    path.parent.mkdir(parents=True, exist_ok=True)
    import tempfile
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False) as f:
        tmp = Path(f.name)
        json.dump(files, f)
    try:
        tmp.replace(path)
    finally:
        tmp.unlink(missing_ok=True)


def parse_files(text: str) -> list[tuple[str, str]]:
    """Gemini reply → [(name, source)]: every fenced block (or the whole text) that has an `export default`."""
    blocks = [b.strip() for b in FENCE.findall(text)] or [text.strip()]
    return [(f"v{i + 1}.tsx", b) for i, b in enumerate(b for b in blocks if "export default" in b or "export const meta" in b)]


def _prompt(name: str, kind: str, description: str, context: str, designs: int, feedback: str, prev: str) -> str:
    p = library.prompt_text(name, kind, description, context, n_designs=designs)
    p += ("\n\nIMPORTANT: output ONLY ```tsx code blocks (one per design), no prose. The code is compiled and rendered "
          "automatically; it must work on the first try: import ONLY from 'react', 'three' and '../../kit'; use only "
          "components/helpers listed above with exactly those prop names; never `new` a three.js object per frame; "
          "In JSX text escape literal angle brackets using entities or string expressions. Never use raw > or < in JSX text. "
          "no text longer than a few words. Make it look rich and specific to the description (props, details, colour "
          "accents, a bit of `t` animation) — it must read clearly in a vertical 9:16 frame. For sets put recognizable focal geometry behind z=-2 or above y=4; ClearZone hides central geometry. For props use opaque visible meshes with lighting-independent accents and a recognizable silhouette. Keep the centre of the frame "
          "clear for the characters. NEVER put large transparent / glowing spheres, discs or light cones in front of "
          "screens, signs or the centre (they wash out the text): lights are small fixtures above or behind, screens "
          "stay fully readable. Screen/sign text must fit the story (no 'BREAKING NEWS' unless the story is news).")
    p += ("\nCINEMATIC ART DIRECTION: build a coherent environment with foreground, middle ground and distant layers; "
          "use bevel-like edge details, structural seams, panels, fasteners and recognizable functional parts where appropriate. "
          "Use physically plausible meshStandardMaterial roughness and metalness, restrained saturated accents, and contrasting "
          "materials instead of uniform plastic colors. Keep silhouettes readable on mobile. Animate the actual mechanism "
          "described in the brief with deterministic time-based motion, not arbitrary spinning or bouncing. "
          "For sets, use repeated architectural details and depth cues without obstructing the central action. "
          "Reuse geometry through groups or bounded arrays; avoid expensive shaders, external textures and excessive mesh counts.")
    if feedback:
        p += (f"\n\nYOUR PREVIOUS ATTEMPT FAILED. Error:\n{feedback[:1500]}\n\nPrevious code:\n```tsx\n{prev[:14000]}\n```\n"
              "Fix the error and return the complete corrected file(s). Prefer native React Three Fiber mesh, boxGeometry, sphereGeometry, cylinderGeometry and meshStandardMaterial instead of custom kit helpers when their signatures are uncertain. All position, rotation and scale vectors must have three numbers. transparent, castShadow and receiveShadow are booleans; opacity is numeric. Never reference undeclared components.")
    return p


REVIEW_PROMPT = """You are the art director of a 3D stick-figure explainer channel. The image is a preview of ONE new 3D {kind}
called "{name}" that must look like this brief:

{description}

This is an isolated square preview of the generated object, without characters. Ignore the preview label. Check:
1. Does it clearly show the brief (recognisable, specific, detailed enough — not an empty box or a toy)?
2. Reject cropped props, missing required features, tiny subjects, excessive blank space, invisible geometry, unintended intersections or floor clipping. For sets, intentional room boundaries outside the frame are acceptable.
3. Check material differentiation, functional detail, depth and visual hierarchy; reject generic primitive-only substitutes when the brief requires a recognizable mechanism.
4. Is any text unreadable, cut off or irrelevant to the brief? Are colours muddy or the whole image too dark/empty?
Answer ONLY JSON: {{"score": 1-10, "critical": true or false, "problems": ["concrete, fixable problem described in terms of the code (what to move/resize/add/remove)"]}}
Set critical=true for any missing required feature, semantic mismatch, cropped prop or unusable framing, regardless of score. Score 8+ and critical=false are required."""


def review(png: Path, o: dict) -> tuple[int, list[str]]:
    """Gemini looks at the rendered preview and scores it. Failure to review rejects the object."""
    try:
        from google.genai import types as T

        part = T.Part.from_bytes(data=Path(png).read_bytes(), mime_type="image/png")
        r = gemini.generate([part, REVIEW_PROMPT.format(kind=o.get("kind", "prop"), name=o["name"], description=o.get("description", ""))],
                            T.GenerateContentConfig(response_mime_type="application/json", temperature=0.2))
        d = json.loads(r.text[r.text.find("{"): r.text.rfind("}") + 1])
        score = d["score"]
        if type(score) is not int or not 1 <= score <= 10 or not isinstance(d.get("problems"), list):
            raise ValueError("invalid visual review")
        if type(d.get("critical")) is not bool:
            raise ValueError("missing critical verdict")
        if d["critical"]:
            score = 0
        return score, [str(x) for x in d["problems"]][:5]
    except Exception as e:  # noqa: BLE001
        print(f"objgen: review skipped ({str(e)[:120]})", flush=True)
        return 0, ["Visual review unavailable; retry validation"]


def review_views(views: list[str], o: dict) -> tuple[int, list[str]]:
    if len(views) != 3:
        return 0, ["Missing required multi-angle previews"]
    results = []
    for p in views:
        result = review(Path(p), o)
        # Retry transient reviewer failures on the same image, not new geometry.
        for delay in (2, 5):
            if result != (0, ["Visual review unavailable; retry validation"]):
                break
            time.sleep(delay)
            result = review(Path(p), o)
        results.append(result)
    return min(s for s, _ in results), [f"{angle}: {problem}" for angle, (_, problems) in zip(("front", "three-quarter", "side"), results) for problem in problems]


def _validate_code_response(text: str) -> None:
    if not parse_files(text or ""):
        raise ValueError("No usable TSX code returned")


def _write_code(o: dict, context: str, designs: int, feedback: str, prev: str, k: int) -> tuple[list[tuple[str, str]], str]:
    """One Gemini call → ([(file, source)], error)."""
    try:
        r = router.generate("object_generation", _prompt(o["name"], o["kind"], o.get("description", ""), context, designs, feedback, prev),
                            types.GenerateContentConfig(temperature=0.7 if k == 0 else 0.4),
                            validate=_validate_code_response)
        files = parse_files(r.text or "")[:designs]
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
    if not todo:
        return out
    if not cfg().get("enabled", True):
        out["failed"] = {o["name"]: "Object generation disabled" for o in todo}
        return out
    attempts, designs = int(cfg().get("attempts", 3)), int(cfg().get("designs", 1))
    budget = float(cfg().get("max_minutes", 25)) * 60
    context = f"{script.get('title', '')} — new object for a 3D stick-figure explainer short"
    t0 = time.time()
    if notify:
        tg.send(f"🧩 AI {len(todo)} naye 3D object bana raha hai: " + ", ".join(f"<b>{tg.esc(o['name'])}</b>" for o in todo))
    open_ = {o["name"]: o for o in todo}
    feedback: dict[str, str] = {}
    prev: dict[str, str] = {}
    for k in range(attempts):
        if not open_ or (k > 0 and time.time() - t0 > budget):
            break
        names = list(open_)
        cached = {n for n in names if k == 0 and _restore_cached(open_[n])}
        with ThreadPoolExecutor(max_workers=3) as ex:
            written = list(ex.map(lambda n: ([], "cache-hit") if n in cached else _write_code(open_[n], context, designs, feedback.get(n, ""), prev.get(n, ""), k), names))
        ready: list[str] = []
        for n, (files, err) in zip(names, written):
            if err == "cache-hit":
                prev[n] = next((library.PENDING_DIR / n).glob("v*.tsx")).read_text(encoding="utf-8")
                print(f"objgen: cache hit {n}; revalidating", flush=True)
                ready.append(n)
                continue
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
            approved = []
            for design in r["ok"]:
                png = r["previews"].get(design)
                views = r.get("views", {}).get(design, [])
                score, problems = review_views(views, open_[n])
                print(f"objgen: {n}/{design} review {score}/10 {problems}", flush=True)
                if score >= int(cfg().get("min_score", 8)):
                    approved.append(design)
                else:
                    r["errors"][design] = f"VISUAL REVIEW {score}/10: " + ("; ".join(problems) or "Object not recognizable; improve geometry and framing")
            cached_files = [(f"{d}.tsx", (library.PENDING_DIR / n / f"{d}.tsx").read_text(encoding="utf-8")) for d in approved]
            if approved and library.approve(n, approved):
                try:
                    _save_cached(open_[n], cached_files)
                except OSError as e:
                    print(f"objgen: cache write failed: {e}", flush=True)
                out["made"].append(n)
                out["failed"].pop(n, None)
                open_.pop(n, None)
                if notify:
                    for _d, png in [(d, r["previews"][d]) for d in approved][:1]:
                        tg.send_photo(Path(png).read_bytes(), f"🧩 <b>{tg.esc(n)}</b> ({open_.get(n, {}).get('kind') or next((o['kind'] for o in todo if o['name'] == n), '')}) ✅ visual QA passed")
            else:
                # Feed the actual failing design back to the bounded repair round.
                for d in r["errors"]:
                    failed_file = library.PENDING_DIR / n / f"{d}.tsx"
                    if failed_file.is_file():
                        prev[n] = failed_file.read_text(encoding="utf-8")
                        break
                err = "\n".join(f"{d}: {e}" for d, e in r["errors"].items()) or "No approved design registered"
                out["failed"][n] = feedback[n] = err
                library.discard(n)
                print(f"objgen: {n} round {k + 1}/{attempts} failed: {err[:300]}", flush=True)
        print(f"objgen: round {k + 1} done — {len(out['made'])}/{len(todo)} ok, {round((time.time() - t0) / 60, 1)} min", flush=True)
    for n in open_:
        out["failed"].setdefault(n, "Object generation stopped before approval (attempt or time budget exhausted)")
        library.discard(n)
    if notify:
        for n in open_:
            tg.send(f"⚠️ <b>{tg.esc(n)}</b> nahi bana — object unverified; render eligibility will be checked.\n<code>{tg.esc(out['failed'].get(n, ''))[:400]}</code>")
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
