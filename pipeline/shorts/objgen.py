"""Gemini writes the NEW 3D objects of every video itself (no Claude prompt / Telegram round-trip).

For each object the script declared but the library doesn't have:
    Gemini writes the .tsx  →  static check + syntax + real Remotion still (render.validate_pending)
    errors → the code + error go back to Gemini (up to `object_gen.attempts` tries)
    good   → written to video3d/src/objects/<name>/ ONLY for this render (library.approve is the mechanism the renderer
             needs), preview photo to Telegram
After the video is rendered `cleanup(names)` deletes them again — nothing of a video is stored or committed.
Runs on the runner (needs Node + Chrome). Only compiler- and render-validated designs are used; explainer objects are never visually scored or reused.
"""
from __future__ import annotations

import re
import shutil
import time
import traceback
from pathlib import Path

from google.genai import types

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
          "automatically; import ONLY from 'react' and '../../kit'. Use the listed kit components and <group> "
          "containers only; do not import "
          "three, write raw <mesh>/<geometry>/<material> JSX, or invent component props. The code must type-check; "
          "In JSX text escape literal angle brackets using entities or string expressions. Never use raw > or < in JSX text. "
          "No text longer than a few words. Make it specific and immediately recognizable: build a strong silhouette "
          "first, then add a small number of functional details and contrasting materials. Use roughly 8–24 purposeful "
          "kit pieces, not piles of unrelated primitives. Keep it readable in a vertical 9:16 frame. For sets put "
          "recognizable focal geometry behind z=-2 or above y=4; ClearZone hides central geometry. For props use "
          "opaque pieces and a recognizable silhouette. Keep the centre of the frame "
          "clear for the characters. NEVER put large transparent / glowing spheres, discs or light cones in front of "
          "screens, signs or the centre (they wash out the text): lights are small fixtures above or behind, screens "
          "stay fully readable. Screen/sign text must fit the story (no 'BREAKING NEWS' unless the story is news).")
    p += ("\nCINEMATIC ART DIRECTION: build a coherent environment with foreground, middle ground and distant layers; "
          "use bevel-like edge details, structural seams, panels, fasteners and recognizable functional parts where appropriate. "
          "Use the kit's metal/emissive/opacity props sparingly, with restrained saturated accents and contrasting materials. "
          "Keep silhouettes readable on mobile. Animate the actual mechanism "
          "described in the brief with deterministic time-based motion, not arbitrary spinning or bouncing. "
          "For sets, use repeated architectural details and depth cues without obstructing the central action. "
          "Reuse geometry through groups or bounded arrays; avoid expensive shaders, external textures and excessive mesh counts.")
    p += ("\nTYPESCRIPT TYPE SAFETY: position, rotation, Stick.from/to, and Box.size are three-number arrays; Plane.size "
          "is a two-number array; scale is a number or a three-number array. Dimensions, radius, height, opacity, and "
          "emissiveIntensity are numbers. Kit flags such as metal, flat, and open are booleans, never 0/1. "
          "Use only these palette keys: white, offWhite, ink, dark, navy, "
          "blue, sky, teal, green, yellow, orange, red, pink, purple, brown, wood, gray, steel, black, screen, glow. "
          "Examples: <Box position={[0, 1, 0]} size={[1, 0.5, 0.2]} color={palette.dark} metal />; "
          "<Cyl position={[0, 0.5, 0]} r={0.4} h={1} sides={24} color={palette.steel} />; "
          "<Stick from={[-0.5, 0, 0]} to={[0.5, 1, 0]} r={0.03} color={palette.ink} />. "
          "For compiler errors, correct the specific prop/value type; do not cast with `any`.")
    if feedback:
        p += (f"\n\nYOUR PREVIOUS ATTEMPT FAILED. Error:\n{feedback[:1500]}\n\nPrevious code:\n```tsx\n{prev[:14000]}\n```\n"
              "Fix every listed compiler error and return the complete corrected file(s). Inspect each failing JSX prop and correct both the prop name and value type. Replace unknown palette properties with one of the listed keys. Use documented kit helpers instead of raw React Three Fiber elements when a signature is uncertain. All position, rotation, from/to and Box size vectors must have three numbers. Never reference undeclared components.")
    return p


def _validate_code_response(text: str) -> None:
    if not parse_files(text or ""):
        raise ValueError("No usable TSX code returned")


def _write_code(o: dict, context: str, designs: int, feedback: str, prev: str, k: int) -> tuple[list[tuple[str, str]], str]:
    """One Gemini call → ([(file, source)], error)."""
    try:
        r = router.generate("object_generation", _prompt(o["name"], o["kind"], o.get("description", ""), context, designs, feedback, prev),
                            types.GenerateContentConfig(temperature=0.25 if k == 0 else 0.15),
                            validate=_validate_code_response, purpose="object_generation")
        files = parse_files(r.text or "")[:designs]
        return (files, "") if files else ([], "Gemini returned no code block with `export default`")
    except Exception as e:  # noqa: BLE001
        traceback.print_exc()
        return [], f"{type(e).__name__}: {e}"[:800]


def ensure_objects(script: dict, work: Path, notify: bool = True) -> dict:
    """Generate every missing object of this script. Returns {"made": [...], "failed": {name: error}}.

    Rounds (≤ attempts): Gemini writes open objects IN ORDER → ONE Remotion bundle + a still per design checks
    them all → good ones are approved, bad ones go to the next round with their error. A time budget
    (object_gen.max_minutes) stops the loop so the video render always gets its time."""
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
        written = [_write_code(open_[n], context, designs, feedback.get(n, ""), prev.get(n, ""), k) for n in names]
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
            approved = list(r["ok"])
            if approved and library.approve(n, approved):
                out["made"].append(n)
                out["failed"].pop(n, None)
                open_.pop(n, None)
                if notify:
                    for _d, png in [(d, r["previews"][d]) for d in approved][:1]:
                        kind = next((o["kind"] for o in todo if o["name"] == n), "")
                        tg.send_photo(Path(png).read_bytes(), f"🧩 <b>{tg.esc(n)}</b> ({kind}) ✅ syntax + render checks passed")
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
