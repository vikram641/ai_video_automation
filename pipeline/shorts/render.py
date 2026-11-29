"""Script + voice → Remotion props → MP4. Also renders preview stills of pending objects for approval."""
from __future__ import annotations

import json
import os
import random
import re
import shutil
import subprocess
from pathlib import Path

from ..config import ASSETS_DIR, CFG
from . import library

V3D = library.V3D
FPS = 30


def cfg() -> dict:
    return CFG.get("shorts") or {}


def _npx(*args: str, timeout: int = 7200) -> subprocess.CompletedProcess:
    env = dict(os.environ)
    if os.environ.get("GITHUB_ACTIONS"):
        env.setdefault("REMOTION_GL", "swangle")
    return subprocess.run(["npx", "--no-install", "remotion", *args], cwd=V3D, capture_output=True, text=True,
                          timeout=timeout, env=env)


def ensure_node_modules() -> None:
    if not (V3D / "node_modules" / "remotion").exists():
        subprocess.run(["npm", "ci", "--no-audit", "--no-fund"], cwd=V3D, check=True)


def substitute(script: dict, lib: dict) -> tuple[dict, list[str]]:
    """Objects not in the library → their fallback (or dropped). Returns (script copy, notes)."""
    fb = {o["name"]: o.get("fallback") for o in script.get("new_objects", [])}
    notes = []
    out = json.loads(json.dumps(script))
    for sc in out["scenes"]:
        if sc.get("set") and sc["set"] not in lib:
            new = fb.get(sc["set"]) if fb.get(sc["set"]) in lib else None
            notes.append(f"{sc['set']} → {new or 'plain background'}")
            sc["set"] = new
        keep = []
        for p in sc.get("props", []):
            if p["name"] in lib:
                keep.append(p)
            elif fb.get(p["name"]) in lib:
                notes.append(f"{p['name']} → {fb[p['name']]}")
                keep.append({**p, "name": fb[p["name"]]})
            else:
                notes.append(f"{p['name']} → (skipped)")
        sc["props"] = keep
    return out, sorted(set(notes))


def build_props(script: dict, words: list[dict], audio_rel: str, total: float, music_rel: str | None) -> dict:
    scenes = script["scenes"]
    starts = {}
    for w in words:
        starts.setdefault(w["scene"], w["start"])
    end_time = total + 0.7
    out_scenes = []
    for i, sc in enumerate(scenes):
        t0 = 0.0 if i == 0 else starts.get(sc["id"], 0.0) - 0.08
        t1 = end_time if i == len(scenes) - 1 else starts.get(scenes[i + 1]["id"], end_time) - 0.08
        f0, f1 = round(t0 * FPS), round(t1 * FPS)
        if f1 - f0 < 12:  # bahut chhota scene → pichhle mein mila do
            if out_scenes:
                out_scenes[-1]["duration"] += max(0, f1 - f0)
            continue
        cast = script.get("cast", {})
        out_scenes.append({
            "id": sc["id"], "from": f0, "duration": f1 - f0,
            "set": {"name": sc["set"]} if sc.get("set") else None,
            "props": [{k: v for k, v in p.items() if v} for p in sc.get("props", [])],
            "characters": [{"look": cast.get(c["who"], {}), "expression": c["expression"], "action": c["action"]}
                           for c in sc.get("characters", [])],
            "screen_text": sc.get("screen_text") or None, "stat": sc.get("stat") or None,
            "camera": sc.get("camera") or "static", "mood": sc.get("mood") or None, "accent": sc.get("accent") or None,
        })
    # fix gaps / overlaps so scenes tile exactly
    for a, b in zip(out_scenes, out_scenes[1:]):
        a["duration"] = b["from"] - a["from"]
    total_frames = round(end_time * FPS)
    if out_scenes:
        out_scenes[-1]["duration"] = total_frames - out_scenes[-1]["from"]
    return {"durationInFrames": total_frames, "audio": audio_rel, "music": music_rel,
            "musicVolume": float(cfg().get("music_volume", 0.08)),
            "scenes": out_scenes, "words": [{"text": w["text"], "start": w["start"], "end": w["end"]} for w in words],
            "watermark": cfg().get("watermark") or None}


def pick_music() -> Path | None:
    folder = ASSETS_DIR / "music" / cfg().get("music_mood", "happy")
    tracks = sorted(folder.glob("*.mp3")) if folder.exists() else []
    return random.choice(tracks) if tracks else None


def render_short(script: dict, audio: Path, words: list[dict], run_id: str, out: Path) -> Path:
    """Copies media into public/run/<id>/, writes props, renders MP4 → out."""
    from .voice import duration

    ensure_node_modules()
    library.sync()
    library.write_pending_registry({})  # normal render: pending (unchecked) code kabhi bundle mein nahi
    pub = V3D / "public" / "run" / run_id
    shutil.rmtree(pub, ignore_errors=True)
    pub.mkdir(parents=True)
    a_dst = pub / f"voice{audio.suffix}"
    shutil.copy(audio, a_dst)
    music = pick_music()
    m_rel = None
    if music:
        shutil.copy(music, pub / "music.mp3")
        m_rel = f"run/{run_id}/music.mp3"
    props = build_props(script, words, f"run/{run_id}/{a_dst.name}", duration(audio), m_rel)
    props_file = pub / "props.json"
    props_file.write_text(json.dumps(props, indent=1))
    out.parent.mkdir(parents=True, exist_ok=True)
    scale = str(cfg().get("render_scale", 1))
    conc = str(cfg().get("concurrency", os.cpu_count() or 2))
    r = _npx("render", "Short", str(out.resolve()), f"--props={props_file.resolve()}", f"--scale={scale}",
             f"--concurrency={conc}", "--codec=h264", "--crf=20", "--audio-codec=aac", "--log=info")
    if r.returncode != 0 or not out.exists():
        raise RuntimeError("Remotion render fail:\n" + (r.stderr or r.stdout)[-2500:])
    shutil.rmtree(pub, ignore_errors=True)
    return out


# ───────────────────────────── pending object check ─────────────────────────────

def _syntax_check(path: Path) -> str | None:
    """esbuild transform (ships with Remotion) → syntax error text or None."""
    js = ("const esbuild=require('esbuild');const fs=require('fs');"
          "try{esbuild.transformSync(fs.readFileSync(process.argv[1],'utf8'),{loader:'tsx',jsx:'automatic'});}"
          "catch(e){console.log((e.errors||[]).map(x=>`line ${x.location?x.location.line:'?'}: ${x.text}`).join('\\n')||String(e));process.exit(1);}")
    r = subprocess.run(["node", "-e", js, str(path)], cwd=V3D, capture_output=True, text=True)
    return None if r.returncode == 0 else (r.stdout or r.stderr).strip()[:800]


def validate_pending(name: str, workdir: Path) -> dict:
    """Static rules + syntax + real render of each pending design.
    Returns {"ok": [designs], "errors": {design: text}, "previews": {design: png path}}."""
    ensure_node_modules()
    designs = library.pending().get(name, [])
    errors: dict[str, str] = {}
    good = []
    for d in designs:
        f = library.PENDING_DIR / name / f"{d}.tsx"
        probs = library.check_code(f.read_text(encoding="utf-8"))
        if probs:
            errors[d] = "; ".join(probs)
            continue
        syn = _syntax_check(f)
        if syn:
            errors[d] = "syntax error — " + syn
            continue
        good.append(d)
    previews: dict[str, str] = {}
    workdir = workdir.resolve()  # Remotion video3d/ se chalta hai → relative path galat jagah jaata
    workdir.mkdir(parents=True, exist_ok=True)
    if good:
        library.sync()
        library.write_pending_registry({name: good})
        bundle = workdir / "bundle"
        r = _npx("bundle", f"--out-dir={bundle}")
        if r.returncode != 0:
            for d in good:
                errors[d] = "bundle error — " + (r.stderr or r.stdout)[-800:]
            good = []
        for d in list(good):
            png = workdir / f"{name}_{d}.png"
            r = _npx("still", str(bundle), "ObjectPreview", str(png), f"--props={json.dumps({'object': name, 'design': d, 'pending': True})}",
                     "--frame=36", "--log=verbose", timeout=900)
            log = (r.stdout or "") + (r.stderr or "")
            m = re.search(r"\[object-error\][^\n]*", log)
            if r.returncode != 0 or not png.exists():
                lines = [ln.strip() for ln in log.splitlines()
                         if re.search(r"(Type|Reference|Range|Syntax)?Error\b|is not defined|Cannot read", ln) and " at " not in ln[:6]]
                errors[d] = "render error — " + ("\n".join(dict.fromkeys(lines))[:700] or log[-700:])
                good.remove(d)
            elif m:
                errors[d] = "runtime error — " + m.group(0)[:600]
                good.remove(d)
            else:
                previews[d] = str(png)
        library.write_pending_registry({})
    return {"ok": good, "errors": errors, "previews": previews}
