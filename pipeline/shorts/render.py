"""Script + voice → Remotion props → MP4. Also renders preview stills of pending objects for approval."""
from __future__ import annotations

import json
import hashlib
import os
import random
import re
import shutil
import subprocess
from pathlib import Path

from ..config import ASSETS_DIR, CFG
from . import library, scene_plan

V3D = library.V3D
FPS = 30
TAIL = 0.7  # seconds of video after the last spoken word


def cfg() -> dict:
    return CFG.get("shorts") or {}


def _npx(*args: str, timeout: int = 7200) -> subprocess.CompletedProcess:
    env = dict(os.environ)
    if os.environ.get("GITHUB_ACTIONS"):
        env.setdefault("REMOTION_GL", "swangle")
    return subprocess.run(["npx", "--no-install", "remotion", *args], cwd=V3D, capture_output=True, text=True,
                          timeout=timeout, env=env)


def _render_streaming(*args: str) -> tuple[int, str]:
    """Remotion render with live progress in the Actions log (every ~10%) — a running job showed nothing for 90 min."""
    import time
    import threading
    from .runtime import settings
    _, timeout = settings(cfg())

    env = dict(os.environ)
    if os.environ.get("GITHUB_ACTIONS"):
        env.setdefault("REMOTION_GL", "swangle")
    p = subprocess.Popen(["npx", "--no-install", "remotion", *args], cwd=V3D, stdout=subprocess.PIPE,
                         stderr=subprocess.STDOUT, text=True, env=env, start_new_session=(os.name != "nt"))
    expired = threading.Event()
    def stop():
        if p.poll() is None:
            expired.set()
            if os.name != "nt":
                import signal
                try: os.killpg(p.pid, signal.SIGKILL)
                except ProcessLookupError: pass
            else:
                subprocess.run(["taskkill", "/PID", str(p.pid), "/T", "/F"], capture_output=True, timeout=30)
    timer = threading.Timer(timeout, stop)
    timer.daemon = True
    timer.start()
    tail: list[str] = []
    last_pct, t0 = -10, time.time()
    object_errors = set()
    try:
        for line in p.stdout:  # type: ignore[union-attr]
            line = line.rstrip()
            tail = (tail + [line])[-60:]
            if "[object-error]" in line:
                object_errors.add(line[:500])
            m = re.search(r"Rendered (\d+)/(\d+)", line)
            if m:
                pct = int(m.group(1)) * 100 // max(1, int(m.group(2)))
                if pct >= last_pct + 10:
                    last_pct = pct
                    print(f"render: {pct}% ({m.group(1)}/{m.group(2)} frames, {round((time.time() - t0) / 60, 1)} min)", flush=True)
            elif "Encoded" in line or "Bundling done" in line:
                print(f"render: {line[:120]} ({round((time.time() - t0) / 60, 1)} min)", flush=True)
        code = p.wait()
    finally:
        timer.cancel()
        if p.poll() is None: stop()
    if expired.is_set():
        return 1, "Render exceeded configured timeout"
    if object_errors:
        return 1, "\n".join(sorted(object_errors))
    return code, "\n".join(tail)


def ensure_node_modules() -> None:
    if not (V3D / "node_modules" / "remotion").exists():
        subprocess.run(["npm", "ci", "--no-audit", "--no-fund"], cwd=V3D, check=True)


def substitute(script: dict, lib: dict, allow_fallback: bool = True) -> tuple[dict, list[str]]:
    """Resolve missing assets for legacy news scripts; explainer renders can forbid substitutions."""
    out = json.loads(json.dumps(script))
    if not allow_fallback:
        return out, []

    fb = {o["name"]: o.get("fallback") for o in script.get("new_objects", [])}
    notes = []

    def verified(name: str | None, kind: str) -> bool:
        asset = lib.get(name) or {}
        return asset.get("kind") == kind and bool(asset.get("designs"))

    for sc in out["scenes"]:
        if sc.get("set") and not verified(sc["set"], "set"):
            old = sc["set"]
            candidate = fb.get(old)
            new = candidate if verified(candidate, "set") else None
            notes.append(f"{old} → {new or 'plain background'}")
            sc["set"] = new
        keep = []
        for p in sc.get("props", []):
            if verified(p["name"], "prop"):
                keep.append(p)
            else:
                candidate = fb.get(p["name"])
                if verified(candidate, "prop"):
                    notes.append(f"{p['name']} → {candidate}")
                    keep.append({**p, "name": candidate})
                else:
                    notes.append(f"{p['name']} → (skipped)")
        sc["props"] = keep
    return out, sorted(set(notes))


def pick_designs(script: dict, seed: str) -> dict[str, str]:
    """Har video mein har object ka ek design (random, par poori video mein wahi → location continuity)."""
    lib = library.load()
    rnd = random.Random(seed)
    names = {sc["set"] for sc in script["scenes"] if sc.get("set")} | {p["name"] for sc in script["scenes"] for p in sc.get("props", [])}
    return {n: rnd.choice(lib[n]["designs"]) for n in sorted(names) if n in lib}


def build_props(script: dict, words: list[dict], audio_rel: str, total: float, music_rel: str | None, seed: str = "") -> dict:
    scenes = script["scenes"]
    designs = pick_designs(script, seed)
    end_time = total + TAIL
    out_scenes = []
    cast = script.get("cast", {})
    identities = {who: int.from_bytes(hashlib.sha256(who.encode()).digest()[:2], "big") for who in cast}
    for sc, (f0, f1) in zip(scenes, scene_plan.scene_frames(scenes, words, total, FPS, TAIL)):
        out_scenes.append({
            "id": sc["id"], "from": f0, "duration": f1 - f0,
            "set": {"name": sc["set"], "design": designs.get(sc["set"])} if sc.get("set") else None,
            "props": [{**{k: v for k, v in p.items() if v}, "design": designs.get(p["name"])} for p in sc.get("props", [])],
            "focus": int(sc.get("focus") or 0), "target": sc.get("target") or None,
            "characters": [{"identity": c["who"], "seed": identities[c["who"]], "look": dict(cast[c["who"]]), "expression": c["expression"], "action": c["action"]}
                           for c in sc.get("characters", [])],
            "screen_text": sc.get("screen_text") or None, "stat": sc.get("stat") or None,
            "camera": sc.get("camera") or "static", "mood": sc.get("mood") or None, "accent": sc.get("accent") or None,
        })
    required = {o["name"] for o in script.get("new_objects", [])}
    def assets(rows):
        return {s["set"]["name"] if isinstance(s.get("set"), dict) else s.get("set") for s in rows} | {p["name"] for s in rows for p in s.get("props", [])}
    missing = (required & assets(scenes)) - assets(out_scenes)
    if missing:
        raise RuntimeError("Required assets lost during scene timing: " + ", ".join(sorted(missing)))
    # background dikhna chahiye: close shots max ~25% aur kabhi 2 se zyada lagataar nahi → baaki wide variants
    close = {"close_up", "extreme_close_up", "medium", "over_shoulder"}
    wides = ["static", "wide", "dolly_left", "push_in", "dolly_right", "pan_left", "orbit"]
    run_len, n_close = 0, 0
    for k, sc in enumerate(out_scenes):
        if sc["props"]:
            sc["camera"] = "wide"
        if sc["camera"] in close:
            if run_len >= 1 or n_close >= max(2, len(out_scenes) // 4):
                sc["camera"] = wides[k % len(wides)]
                run_len = 0
            else:
                run_len, n_close = run_len + 1, n_close + 1
        else:
            run_len = 0
    # stat cards kam: kam se kam 3 shots ka gap, max 8 (2026-11-29: lagbhag har shot mein card tha)
    last, count = -9, 0
    for k, sc in enumerate(out_scenes):
        if sc.get("stat"):
            if k - last < 4 or count >= 7:
                sc["stat"] = None
            else:
                last, count = k, count + 1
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


def render_short(script: dict, audio: Path, words: list[dict], run_id: str, out: Path,
                 photos: dict[int, Path] | None = None) -> Path:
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
    total = duration(audio)
    music = pick_music()
    m_rel = None
    if music:
        shutil.copy(music, pub / "music.mp3")
        m_rel = f"run/{run_id}/music.mp3"
    elif cfg().get("bgm_synth", True):  # no mp3 in assets/music → generated documentary-style pad (tone-aware)
        from . import sfx
        sfx.make_bgm("suspense" if script.get("style") == "explainer" and script.get("tone") in (None, "", "light") else (script.get("tone") or "light"), total + 1.0, pub / "music.wav")
        m_rel = f"run/{run_id}/music.wav"
    # Normalize narration without altering its timeline.
    normalized = pub / "voice_normalized.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(a_dst), "-af", "loudnorm=I=-16:TP=-2:LRA=11", "-ar", "48000", str(normalized)], check=True, timeout=300)
    a_dst = normalized
    props = build_props(script, words, f"run/{run_id}/{a_dst.name}", total, m_rel, seed=run_id + script.get("title", ""))
    props["flat"] = str(cfg().get("character_style", "flat")) == "flat"  # 2D flat sprite characters in the 3D world
    for sc in props["scenes"]:  # story photos (Gemini) → photo card in the shot (needs ≥ 1.2 s on screen)
        f = (photos or {}).get(sc["id"])
        if f and sc["duration"] >= 36:
            shutil.copy(f, pub / f.name)
            sc["image"] = f"run/{run_id}/{f.name}"
            sc["stat"] = None  # the photo card owns the top of the frame
    if cfg().get("sfx", True):
        from . import sfx
        sfx.make_sfx(props["scenes"], total + TAIL, pub / "sfx.wav")
        props["sfx"] = f"run/{run_id}/sfx.wav"
        props["sfxVolume"] = float(cfg().get("sfx_volume", 0.9))
    props_file = pub / "props.json"
    from . import video_qa
    out.parent.mkdir(parents=True, exist_ok=True)
    scale = str(cfg().get("render_scale", 1))
    from .runtime import settings
    conc = str(settings(cfg())[0])
    report = out.with_suffix(".qa.json")
    candidate = out.with_name(out.stem + ".candidate.mp4")
    out.unlink(missing_ok=True)
    try:
        for attempt in range(2):
            candidate.unlink(missing_ok=True)
            props_file.write_text(json.dumps(props, indent=1))
            code, tail = _render_streaming("render", "Short", str(candidate.resolve()), f"--props={props_file.resolve()}", f"--scale={scale}", f"--concurrency={conc}", "--codec=h264", "--crf=18", "--audio-codec=aac", "--log=info")
            if code or not candidate.is_file():
                raise RuntimeError("Remotion render failed: " + tail[-2500:])
            errors = video_qa.technical(candidate, props, float(scale))
            try:
                reviews = [] if errors else video_qa.visual(candidate, props, script, pub)
            except Exception as exc:
                report.write_text(json.dumps({"attempt": attempt+1, "passed": False, "error_type": type(exc).__name__}))
                raise
            failed = video_qa.failures(reviews)
            passed = not errors and bool(reviews) and not failed
            report.write_text(json.dumps({"attempt":attempt+1,"technical":errors,"reviews":reviews,"passed":passed},indent=2))
            if passed:
                candidate.replace(out)
                return out
            if attempt or (not errors and not video_qa.repair(props, failed)):
                raise RuntimeError("Final video QA rejected: " + str(errors or failed)[:1500])
        raise RuntimeError("Final video QA exhausted")
    finally:
        candidate.unlink(missing_ok=True)
        shutil.rmtree(pub, ignore_errors=True)


# ───────────────────────────── pending object check ─────────────────────────────

def _syntax_check(path: Path) -> str | None:
    """esbuild transform (ships with Remotion) → syntax error text or None."""
    js = ("const esbuild=require('esbuild');const fs=require('fs');"
          "try{esbuild.transformSync(fs.readFileSync(process.argv[1],'utf8'),{loader:'tsx',jsx:'automatic'});}"
          "catch(e){console.log((e.errors||[]).map(x=>`line ${x.location?x.location.line:'?'}: ${x.text}`).join('\\n')||String(e));process.exit(1);}")
    r = subprocess.run(["node", "-e", js, str(path)], cwd=V3D, capture_output=True, text=True, timeout=60)
    return None if r.returncode == 0 else (r.stdout or r.stderr).strip()[:800]


def _type_check(path: Path) -> str | None:
    import tempfile
    # Extend the real project config, but check only this candidate and its imports.
    with tempfile.TemporaryDirectory(prefix="object-ts-") as tmp:
        config = Path(tmp) / "tsconfig.json"
        config.write_text(json.dumps({"extends": str((V3D / "tsconfig.json").resolve()),
                                      "files": [str(path.resolve())], "include": [], "exclude": []}))
        try:
            r = subprocess.run(["node", str(V3D / "node_modules/typescript/bin/tsc"), "-p", str(config), "--pretty", "false"],
                               cwd=V3D, capture_output=True, text=True, timeout=90)
        except subprocess.TimeoutExpired:
            return "TypeScript validation timed out"
        return None if r.returncode == 0 else (r.stdout + r.stderr)[-2000:]


def validate_many(names: list[str], workdir: Path) -> dict[str, dict]:
    """Static rules + syntax + real render of every pending design of ALL `names` with ONE Remotion bundle
    (a bundle per object cost ~2 min each — the explainer render ran into the 120 min job limit).
    Returns {name: {"ok": [designs], "errors": {design: text}, "previews": {design: png path}}}."""
    ensure_node_modules()
    pend = library.pending()
    res = {n: {"ok": [], "errors": {}, "previews": {}, "views": {}} for n in names}
    good: dict[str, list[str]] = {}
    for name in names:
        for d in pend.get(name, []):
            f = library.PENDING_DIR / name / f"{d}.tsx"
            probs = library.check_code(f.read_text(encoding="utf-8"))
            if probs:
                res[name]["errors"][d] = "; ".join(probs)
                continue
            syn = _syntax_check(f)
            if syn:
                res[name]["errors"][d] = "syntax error — " + syn
                continue
            type_error = _type_check(f)
            if type_error:
                res[name]["errors"][d] = "TypeScript error — " + type_error
                continue
            good.setdefault(name, []).append(d)
    workdir = workdir.resolve()  # Remotion video3d/ se chalta hai → relative path galat jagah jaata
    workdir.mkdir(parents=True, exist_ok=True)
    if good:
        library.sync()
        library.write_pending_registry(good)
        bundle = workdir / "bundle"
        r = _npx("bundle", f"--out-dir={bundle}")
        if r.returncode != 0:
            for name, ds in good.items():
                for d in ds:
                    res[name]["errors"][d] = "bundle error — " + (r.stderr or r.stdout)[-800:]
            good = {}
        for name, ds in good.items():
            for d in ds:
                views = []
                for angle, frame in (("front", 36), ("three-quarter", 54), ("side", 12)):
                    png = workdir / f"{name}_{d}_{angle}.png"
                    png.unlink(missing_ok=True)
                    try:
                        r = _npx("still", str(bundle), "ObjectPreview", str(png), f"--props={json.dumps({'object': name, 'design': d, 'pending': True, 'angle': angle})}",
                                 f"--frame={frame}", "--log=verbose", timeout=180)
                    except subprocess.TimeoutExpired:
                        res[name]["errors"][d] = f"{angle}: preview timed out"
                        break
                    log = (r.stdout or "") + (r.stderr or "")
                    m = re.search(r"\[object-error\][^\n]*", log)
                    if r.returncode != 0 or not png.is_file() or not png.stat().st_size or m:
                        res[name]["errors"][d] = f"{angle}: render error — " + (m.group(0) if m else log[-1200:])
                        break
                    views.append(str(png))
                if len(views) == 3:
                    res[name]["ok"].append(d)
                    res[name]["previews"][d] = views[0]
                    res[name]["views"][d] = views
        library.write_pending_registry({})
    return res


def validate_pending(name: str, workdir: Path) -> dict:
    """Single-object wrapper (manual /object flow). Returns {"ok", "errors", "previews"}."""
    return validate_many([name], workdir)[name]
