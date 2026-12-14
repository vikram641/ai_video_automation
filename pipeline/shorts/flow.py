"""Daily 3D short — Telegram flow.

EXPLAINER style (default, config shorts.style): morning script (+ voiceover text) → user makes the voice in ElevenLabs
and uploads the audio to Telegram → render. New 3D objects of every video are written by Gemini on the runner.
    script_time          Gemini researches a curiosity → 130–150 word script; Telegram gets the voiceover text;
                         runner is dispatched to build the story's NEW 3D objects (objgen.py) meanwhile
    audio upload         voice / audio / mp3 / wav / m4a in the chat → render is requested (whisper aligns the words)
    /shortrender         no audio: render with the bot's own TTS voice
NEWS style (shorts.style: news) is the old flow below.

Tick side (hourly story tick, `tick_step` / `handle_message` / `handle_button`):
    shorts.script_time   Gemini researches today's US news → story script (state/shorts/scripts/<date>.json)
                         Missing 3D objects → bot sends a Claude prompt .txt per object; user replies with code files
    code files arrive    saved to video3d/src/objects_pending/<name>/ → runner checks + renders previews → ✅/❌ buttons
    ✅                    pending → library (video3d/src/objects/<name>/vN.tsx), committed by tick.yml
    shorts.render_time   runner renders the video (news: fallback; explainer: missing fresh objects block render) → Telegram
Runner side (`python -m pipeline shorts`, shorts.yml — needs Node + Chrome): validations + renders.

State (separate owners so the two workflows never conflict):
    state/shorts/tick.json, state/shorts/scripts/*.json   tick
    state/shorts/run.json                                runner
"""
from __future__ import annotations

import json
import os
import shutil
import tempfile
import time
import traceback
from pathlib import Path

from .. import telegram as tg
from ..config import CFG, STATE_DIR, WORK_DIR, at, now, today
from . import library

DIR = STATE_DIR / "shorts"
TICK = DIR / "tick.json"
RUN = DIR / "run.json"
SCRIPTS = DIR / "scripts"
CODE_EXT = (".tsx", ".ts", ".jsx", ".js", ".zip", ".txt")
SCRIPT_CHECKPOINT_VERSION = 2


def cfg() -> dict:
    return CFG.get("shorts") or {}


def explainer() -> bool:
    return str(cfg().get("style") or "explainer") == "explainer"


AUDIO_EXT = (".mp3", ".wav", ".m4a", ".ogg", ".oga", ".opus", ".aac", ".flac", ".mp4")


def audio_of(msg: dict) -> dict | None:
    """Telegram voice note / audio file / audio document → {file_id, name, duration}; else None."""
    for key in ("voice", "audio"):
        a = msg.get(key)
        if a:
            return {"file_id": a["file_id"], "name": a.get("file_name") or f"{key}.ogg", "duration": a.get("duration"),
                    "size": a.get("file_size")}
    doc = msg.get("document") or {}
    name = (doc.get("file_name") or "").lower()
    if doc and ((doc.get("mime_type") or "").startswith("audio/") or name.endswith(AUDIO_EXT)):
        return {"file_id": doc["file_id"], "name": doc.get("file_name") or "audio", "duration": None, "size": doc.get("file_size")}
    return None


def enabled() -> bool:
    return bool(cfg().get("enabled")) and not os.environ.get("PIPELINE_NO_SHORTS")  # tests mein band


def _read(path: Path, default):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else default


def _write(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False) as f:
        tmp = Path(f.name)
        try:
            f.write(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
            f.flush()
            os.fsync(f.fileno())
        except BaseException:
            tmp.unlink(missing_ok=True)
            raise
    try:
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)


def load_tick() -> dict:
    return _read(TICK, {"history": [], "topic": None, "days": {}, "prompt_msgs": {}, "awaiting": {}, "intake": {}})


def save_tick(t: dict) -> None:
    _write(TICK, t)


def load_run() -> dict:
    return _read(RUN, {"renders": {}, "validations": {}})


def save_run(r: dict) -> None:
    _write(RUN, r)


def script_path(d: str) -> Path:
    return SCRIPTS / f"{d}.json"


def _past(key: str, default: str) -> bool:
    hh, mm = (cfg().get(key) or default).split(":")
    return now().time() >= now().time().replace(hour=int(hh), minute=int(mm), second=0, microsecond=0)


def request_dispatch() -> None:
    """Runner workflow chalao — tick.yml state commit ke BAAD (instant.py jaisa marker)."""
    if not os.environ.get("GITHUB_ACTIONS") or os.environ.get("PIPELINE_SANDBOX"):
        print("shorts: local — run `python -m pipeline shorts` yourself", flush=True)
        return
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    (WORK_DIR / "shorts_dispatch").write_text(str(time.time()))


# ───────────────────────────── tick side ─────────────────────────────

def tick_step() -> None:
    if not enabled():
        return
    t = load_tick()
    d = today().isoformat()
    try:
        day = t["days"].get(d)
        if day is None and (_past("script_time", "15:00") or t.get("force_today") == d):
            make_script(t, d)
            day = t["days"].get(d)
        if day and day.get("status") == "scripted" and explainer():
            # explainer: render sirf audio aane par (ya /shortrender) — bas ek reminder
            if not day.get("audio") and not day.get("reminded") and _past("audio_reminder_time", "11:00"):
                day["reminded"] = True
                tg.send("🎙 Aaj ke short ki voice abhi baaki hai — ElevenLabs se audio bana ke yahin bhej do "
                        "(script: <code>/voiceover</code>). Bina audio ke bot ki apni voice se banana ho to <code>/shortrender</code>.")
        elif day and day.get("status") == "scripted":
            script = _read(script_path(d), {})
            missing = still_missing(script)
            due = _past("render_time", "17:45")
            if due or (day.get("force") and not missing):
                day.update({"status": "render_requested", "requested_at": time.time(), "attempts": 0})
                request_dispatch()
        _maybe_validate(t)
        _ensure_running(t, d)
    finally:
        save_tick(t)


def _ensure_running(t: dict, d: str) -> None:
    r = load_run()
    for dd, day in t["days"].items():
        if day.get("status") != "render_requested":
            continue
        rs = r["renders"].get(dd, {})
        if rs.get("status") in ("sent", "failed"):
            day["status"] = rs["status"]
            continue
        if time.time() - day.get("requested_at", 0) > 100 * 60 and day.get("attempts", 0) < 2:
            day["attempts"] = day.get("attempts", 0) + 1
            day["requested_at"] = time.time()
            request_dispatch()


def _maybe_validate(t: dict) -> None:
    r = load_run()
    for name in library.pending():
        h = library.pending_hash(name)
        it = t["intake"].setdefault(name, {})
        if r["validations"].get(name, {}).get("hash") == h:
            continue
        if it.get("requested_hash") == h and time.time() - it.get("requested_at", 0) < 100 * 60:
            continue
        it.update({"requested_hash": h, "requested_at": time.time()})
        request_dispatch()


def still_missing(script: dict) -> list[dict]:
    lib = library.load()
    used = {sc.get("set") for sc in script.get("scenes", [])} | {p["name"] for sc in script.get("scenes", []) for p in sc.get("props", [])}
    return [o for o in script.get("new_objects", []) if o["name"] not in lib and o["name"] in used]


def category_for(t: dict, d: str) -> str | None:
    """User ka /shortcat > config rotation (din ke hisaab se: Mon tech, Tue sports, …)."""
    if t.get("category"):
        return t["category"]
    rot = cfg().get("categories") or []
    if not rot:
        return None
    from datetime import date as _date
    return rot[_date.fromisoformat(d).weekday() % len(rot)]


def checkpoint_for(t: dict, key: dict) -> dict:
    pending = t.get("script_checkpoint") or {}
    if pending.get("key") != key:
        pending = {"key": key}
        t["script_checkpoint"] = pending
    return pending


def make_script(t: dict, d: str, feedback: str = "") -> None:
    from . import writer

    day = t["days"].get(d) or {}
    topic = day.get("requested_topic") if feedback else t.get("topic")
    category = day.get("category") if feedback else None
    category = None if topic else (category or category_for(t, d))
    tg.send((f"🎬 <b>Aaj ka 3D explainer</b> — {('category: <b>' + category + '</b> · ') if category else ''}"
             f"Gemini curiosity research + script likh raha hai…") if explainer() else
            (f"📰 <b>Aaj ka news short</b> — {('category: <b>' + category + '</b> · ') if category else ''}"
             f"Gemini latest US news research kar raha hai…"))
    key = {"date": d, "topic": topic, "category": category, "feedback": feedback,
           "style": writer.style(), "version": SCRIPT_CHECKPOINT_VERSION}
    pending = checkpoint_for(t, key)
    research = pending.get("research") or (day.get("research") if feedback else None)
    if not research:
        research = writer.research(t.get("history", []), topic, category)
    pending["research"] = research
    save_tick(t)
    def checkpoint(candidate):
        pending["draft"] = candidate
        save_tick(t)
    script = writer.write_script(research, feedback, initial=pending.get("draft"), checkpoint=checkpoint, topic=topic)
    _write(script_path(d), script)
    t["days"][d] = {"status": "scripted", "title": script["title"], "research": research, "force": t.get("force_today") == d,
                    "category": category, "requested_topic": topic}
    t.pop("script_checkpoint", None)
    if not feedback:
        t.pop("topic", None)
        t.pop("category", None)
    t["history"] = (t.get("history", []) + [script.get("topic") or script["title"]])[-60:]
    words = writer.word_count(script)
    missing = still_missing(script)
    if explainer():
        _announce_explainer(t, d, script, category, words, missing)
        return
    lines = [f"📝 <b>{tg.esc(script['title'])}</b>" + (f"  [{category}]" if category else ""),
             f"{len(script['scenes'])} scenes · ~{words} words (~{round(words / 2.45)} sec)", ""]
    for sc in script["scenes"][:30]:
        lines.append(f"{sc['id']}. {tg.esc(sc['narration'][:110])}")
    lines.append("")
    if missing:
        lines.append(f"🧩 <b>{len(missing)} naye 3D object chahiye</b> — prompt files neeche 👇 (Claude se banwa ke "
                     f"code files <b>usi message ke reply</b> mein bhejo). Na aaye to fallback lagega.")
    when = cfg().get("render_time", "17:45")
    lines.append(f"🎬 Video {when} ke baad banegi" + (" (force: objects aate hi)" if t["days"][d]["force"] else "")
                 + ". Badlav chahiye to <code>/shortredo feedback</code>")
    tg.send("\n".join(lines))
    for o in missing:
        ask_object(t, o["name"], o["kind"], o["description"], f"{script['title']} — fallback: {o.get('fallback')}")


def voiceover_text(script: dict) -> str:
    return " ".join(sc["narration"].strip() for sc in script["scenes"])


def _announce_explainer(t: dict, d: str, script: dict, category: str | None, words: int, missing: list[dict]) -> None:
    vo = voiceover_text(script)
    hook = script["scenes"][0]["narration"] if script["scenes"] else ""
    wmin, wmax = int(cfg().get("words_min", 150)), int(cfg().get("words_max", 162))
    ok_len = wmin - 8 <= words <= wmax + 8
    lines = [f"📝 <b>{tg.esc(script['title'])}</b>" + (f"  [{category}]" if category else ""),
             f"{len(script['scenes'])} shots · {words} words (~{round(words / 2.6)} sec)" + ("" if ok_len else f" ⚠️ target {wmin}–{wmax}"),
             f"🪝 Hook: <i>{tg.esc(hook)}</i>"]
    if missing:
        lines.append(f"🧩 {len(missing)} naye 3D object (render ke waqt Gemini banayega, video ke baad delete): "
                     + ", ".join(f"{tg.esc(o['name'])} ({o['kind']})" for o in missing))
    else:
        lines.append("⚠️ Is script mein koi naya object nahi aaya — chaho to <code>/shortredo naye objects banao</code>")
    tg.send("\n".join(lines))
    tg.send("🎙 <b>Voiceover script</b> — ElevenLabs mein paste karo (neeche wala text copy karo):\n\n"
            f"<code>{tg.esc(vo)}</code>\n\nAudio ban jaye to <b>yahin bhej do</b> (voice / mp3 / wav). "
            "Video uske baad banegi. Script badalni ho to <code>/shortredo feedback</code>.\n"
            f"⏱ Audio ~{round(sum(len(sc['narration'].split()) for sc in script['scenes']) / 2.6)} sec ki honi chahiye — {round(float(cfg().get('fit_seconds') or 60))} sec ke video ke liye.")
    with tempfile.TemporaryDirectory() as tmp:
        p = Path(tmp) / f"voiceover_{d}.txt"
        p.write_text(vo + "\n", encoding="utf-8")
        tg.send_document(p, f"📄 voiceover_{d}.txt — sirf bolne wala text")
    if missing and not (CFG.get("shorts") or {}).get("object_gen", {}).get("enabled", True):
        for o in missing:
            ask_object(t, o["name"], o["kind"], o["description"], f"{script['title']} — fallback: {o.get('fallback')}")


def ask_object(t: dict, name: str, kind: str, description: str, context: str = "") -> None:
    txt = library.prompt_text(name, kind, description, context, n_designs=int(cfg().get("designs_per_object", 3)))
    with tempfile.TemporaryDirectory() as tmp:
        p = Path(tmp) / f"{name}_prompt.txt"
        p.write_text(txt, encoding="utf-8")
        m = tg.send_document(p, f"🧩 <b>{tg.esc(name)}</b> ({kind}) chahiye\n{tg.esc(description[:300])}\n\n"
                                f"1. Ye file Claude ko do\n2. Jo .tsx files (ya .zip) bane, <b>is message ko reply</b> karke bhejo")
    t["prompt_msgs"][str(m["message_id"])] = name
    t["awaiting"][name] = {"kind": kind, "description": description, "asked": today().isoformat()}


def _object_for(t: dict, msg: dict, filename: str) -> str | None:
    reply = str((msg.get("reply_to_message") or {}).get("message_id", ""))
    if reply in t["prompt_msgs"]:
        return t["prompt_msgs"][reply]
    cap = (msg.get("caption") or "").strip().lower()
    if cap.startswith("/obj "):
        return library.slug(cap[5:].split()[0])
    grp = msg.get("media_group_id")
    if grp and grp in t.get("groups", {}):
        return t["groups"][grp]
    stem = library.slug(Path(filename).stem)
    for name in sorted(t["awaiting"], key=len, reverse=True):
        if stem.startswith(name):
            return name
    if len(t["awaiting"]) == 1:
        return next(iter(t["awaiting"]))
    return None


def handle_message(msg: dict) -> bool:
    """True = shorts ne message sambhal liya."""
    if not enabled():
        return False
    text = (msg.get("text") or msg.get("caption") or "").strip()
    cmd, _, arg = text.partition(" ")
    cmd = cmd.split("@")[0].lower()
    arg = arg.strip()
    doc = msg.get("document") or {}
    fname = doc.get("file_name") or ""
    aud = audio_of(msg) if explainer() else None
    if aud:
        return handle_audio(msg, aud)
    if doc and fname.lower().endswith(CODE_EXT):
        t = load_tick()
        name = _object_for(t, msg, fname)
        if not name:
            if (msg.get("reply_to_message") or cmd == "/obj"):
                tg.send("🤔 Ye code kis object ka hai? Bot ke prompt message ko reply karke bhejo, ya caption "
                        "<code>/obj naam</code> likho.", reply_to=msg["message_id"])
                return True
            return False
        if msg.get("media_group_id"):
            t.setdefault("groups", {})[msg["media_group_id"]] = name
        with tempfile.TemporaryDirectory() as tmp:
            p = tg.download(doc["file_id"], Path(tmp) / Path(fname.replace("\\", "/")).name)
            files = library.extract_files(fname, p.read_bytes())
        if not files:
            tg.send("⚠️ Is file mein code nahi mila (.tsx/.ts/.js ya .zip bhejo).", reply_to=msg["message_id"])
            return True
        r = load_run()
        fresh = r["validations"].get(name, {}).get("hash") == library.pending_hash(name)  # pichhla batch check ho chuka
        written = library.add_pending(name, files, replace=fresh or name not in library.pending())
        save_tick(t)
        if written:
            tg.send(f"📥 <b>{tg.esc(name)}</b>: {len(written)} design mile ({', '.join(written)}). "
                    f"Check + preview ban raha hai (~10 min)…", reply_to=msg["message_id"])
        else:
            tg.send("⚠️ File mein `export` wala component nahi mila.", reply_to=msg["message_id"])
        return True

    if cmd == "/short":
        t = load_tick()
        d = today().isoformat()
        t["force_today"] = d
        if t.get("topic") and d in t["days"]:
            day = t["days"][d]
            if day.get("status") == "render_requested":
                tg.send("Render pending hai; naya topic agle short ke liye saved hai.")
                return True
            if day.get("requested_topic") != t["topic"]:
                t["days"].pop(d)
                t.pop("pending_redo", None)
                r = load_run()
                r["renders"].pop(d, None)
                save_run(r)
        if d in t["days"]:
            t["days"][d]["force"] = True
            if t["days"][d].get("status") in ("sent", "failed"):
                t["days"][d]["status"] = "scripted"
        save_tick(t)
        tg.send("🎬 Theek hai — aaj ka short abhi: script agle run mein (ya pehle se hai), objects ready hote hi video.")
        return True
    if cmd == "/shorttopic":
        t = load_tick()
        t["topic"] = arg or None
        t.pop("script_checkpoint", None)
        save_tick(t)
        tg.send(f"📰 Agle short ka topic: <b>{tg.esc(arg) or 'Gemini ki marzi (trending)'}</b>")
        return True
    if cmd == "/shortcat":
        t = load_tick()
        cats = list(cfg().get("categories") or [])
        c = arg.lower().strip()
        if c and c not in cats:
            tg.send(f"Category ye ho sakti hai: {', '.join(cats)}")
            return True
        t["category"] = c or None
        t.pop("script_checkpoint", None)
        save_tick(t)
        tg.send(f"🗂 Agle short ki category: <b>{c or 'rotation (din ke hisaab se)'}</b>")
        return True
    if cmd == "/shortredo":
        t = load_tick()
        d = today().isoformat()
        day = t["days"].get(d)
        rs = load_run()["renders"].get(d, {})
        busy = rs.get("status") == "rendering" and time.time() - (day or {}).get("requested_at", 0) < 130 * 60
        if not day or busy:
            tg.send("Aaj ka script abhi redo nahi ho sakta (bana nahi ya video abhi ban rahi hai)." if not day or busy else "")
            return True
        t["pending_redo"] = arg or "Make it funnier and more surprising"
        save_tick(t)
        tg.send("🔄 Agle run mein script dobara likhunga (purani audio/render hat jaayegi — nayi script ki nayi audio bhejna).")
        return True
    if cmd == "/voiceover":
        d = today().isoformat()
        script = _read(script_path(d), None)
        if not script or d not in load_tick()["days"]:
            tg.send("Aaj ka script abhi bana nahi. Pehle /short bhejo.")
        else:
            tg.send("🎙 <b>Voiceover script</b>\n\n<code>" + tg.esc(voiceover_text(script)) + "</code>")
        return True
    if cmd == "/shortrender":
        t = load_tick()
        d = today().isoformat()
        if d in t["days"]:
            t["days"][d].update({"status": "render_requested", "requested_at": time.time(), "attempts": 0})
            r = load_run()
            r["renders"].pop(d, None)
            save_run(r)
            save_tick(t)
            request_dispatch()
            tg.send("🎬 Render shuru ho raha hai" + ("" if t["days"][d].get("audio") else " (audio nahi mili → bot ki apni voice)") + ".")
        else:
            tg.send("Aaj ka script abhi bana nahi. Pehle /short bhejo.")
        return True
    if cmd == "/objects":
        lib = library.load()
        rows = [f"🧱 <b>3D library: {len(lib)} objects</b>"]
        for kind in library.KINDS:
            names = [f"{n} ({len(v['designs'])})" for n, v in sorted(lib.items()) if v["kind"] == kind]
            rows.append(f"<b>{kind}</b>: {', '.join(names) or '-'}")
        pend = library.pending()
        if pend:
            rows.append("⏳ pending: " + ", ".join(pend))
        tg.send("\n".join(rows))
        return True
    if cmd == "/object":
        parts = arg.split(" ", 2)
        if not parts or not parts[0]:
            tg.send("Use: <code>/object naam [set|prop|hero] description</code>\nJaise: <code>/object volcano hero erupting volcano with lava</code>")
            return True
        name = library.slug(parts[0])
        kind = parts[1] if len(parts) > 1 and parts[1] in library.KINDS else "prop"
        desc = parts[2] if len(parts) > 2 else (parts[1] if len(parts) > 1 and parts[1] not in library.KINDS else name)
        t = load_tick()
        ask_object(t, name, kind, desc)
        save_tick(t)
        return True
    if cmd == "/shortstatus":
        tg.send(status())
        return True
    return False


def handle_audio(msg: dict, aud: dict) -> bool:
    """User ki ElevenLabs audio → us din ke script se jodo aur render request karo."""
    t = load_tick()
    d = today().isoformat()
    day = t["days"].get(d)
    if not day and t.get("force_today") == d:
        tg.send("Aaj ka script abhi ready nahi hai. Naya voiceover aane ke baad audio bhejo.")
        return True
    if not day:  # aaj ka script nahi bana → sabse naya bina-audio wala scripted din
        cands = [k for k, v in sorted(t["days"].items()) if v.get("status") == "scripted" and not v.get("audio")]
        d = cands[-1] if cands else d
        day = t["days"].get(d)
    if not day or day.get("status") in ("sent", "failed"):
        tg.send("🎙 Audio mili, par abhi koi script audio ka intezaar nahi kar rahi (aaj ka video ban chuka?). "
                "Naya video chahiye to pehle /short bhejo.", reply_to=msg["message_id"])
        return True
    if day.get("status") == "render_requested" and load_run()["renders"].get(d, {}).get("status") == "rendering":
        tg.send("⏳ Render chal raha hai — ye audio is video mein nahi lag payegi. Video aane ke baad dobara bhejna.",
                reply_to=msg["message_id"])
        return True
    day["audio"] = {"file_id": aud["file_id"], "name": aud["name"], "duration": aud.get("duration"), "at": time.time()}
    dur = aud.get("duration")
    fit = float(cfg().get("fit_seconds") or 0)
    if fit and dur:
        from . import render
        tgt, tol = fit - render.TAIL, float(cfg().get("fit_tolerance", 0.12))
        if abs(dur / tgt - 1) > tol:  # 2026-12-05: 122 s audio for a 60 s short → render timed out silently. Ask first.
            save_tick(t)
            tg.send(f"⚠️ Audio <b>{round(dur)} sec</b> ki hai, par video {round(fit)} sec ki honi chahiye (audio ~{round(tgt * (1 - tol))}–{round(tgt * (1 + tol))} sec). "
                    f"Maine render abhi roka hai.\n\n"
                    f"1️⃣ Chhoti script chahiye: <code>/shortredo isse chhota karo</code> (nayi script + nayi audio)\n"
                    f"2️⃣ Nayi chhoti audio bhej do (script ka sirf pehla hissa bolwa ke)\n"
                    f"3️⃣ Isi audio se hi banana hai: <code>/shortrender</code> (video ~{round(dur + render.TAIL)} sec, zyada time lagega)",
                    reply_to=msg["message_id"])
            return True
    day.update({"status": "render_requested", "requested_at": time.time(), "attempts": 0})
    r = load_run()
    if r["renders"].pop(d, None) is not None:
        save_run(r)
    save_tick(t)
    request_dispatch()
    note = ""
    fit = float(cfg().get("fit_seconds") or 0)
    if fit:
        from . import render
        tgt, tol = fit - render.TAIL, float(cfg().get("fit_tolerance", 0.12))
        if dur and abs(dur / tgt - 1) > tol:
            note = (f"\n⚠️ Audio {round(dur)} sec ki hai — {round(fit)} sec ke video ke liye {round(tgt * (1 - tol))}–{round(tgt * (1 + tol))} sec chahiye. "
                    f"Phir bhi bana raha hoon (video ~{round(dur + render.TAIL)} sec); exact {round(fit)} chahiye to nayi audio bhej dena.")
        elif dur:
            note = f"\n⏱ Video exactly {round(fit)} sec ki hogi (audio ko halka adjust karke)."
    elif dur and not 35 <= dur <= 80:
        note = f"\n⚠️ Audio {round(dur)} sec ki hai (target ~60 sec) — phir bhi bana raha hoon."
    tg.send(f"🎙 Audio mil gayi{f' ({round(dur)} sec)' if dur else ''} — video ban rahi hai (~15–45 min).{note}", reply_to=msg["message_id"])
    return True


def handle_button(cq: dict) -> bool:
    data = cq.get("data", "")
    if not data.startswith("sobj:"):
        return False
    _, action, name = data.split(":", 2)
    r = load_run()
    v = r["validations"].get(name, {})
    if action == "ok":
        designs = v.get("ok") or []
        if not designs or v.get("hash") != library.pending_hash(name):
            tg.answer_callback(cq["id"], "Purana preview — naya check chal raha hai")
            return True
        new = library.approve(name, designs)
        t = load_tick()
        t["awaiting"].pop(name, None)
        save_tick(t)
        tg.answer_callback(cq["id"], "✅ Library mein save")
        tg.send(f"✅ <b>{tg.esc(name)}</b> library mein save: {', '.join(new)}. Ab har video mein use hoga.")
    elif action == "no":
        library.discard(name)
        tg.answer_callback(cq["id"], "❌ Hata diya")
        tg.send(f"❌ <b>{tg.esc(name)}</b> ke designs hata diye. Naye files prompt message ko reply karke bhejo.")
    return True


def pre_tick() -> None:
    """Redo request (Telegram se) → script dobara."""
    if not enabled():
        return
    t = load_tick()
    fb = t.get("pending_redo")
    if fb:
        d = today().isoformat()
        try:
            make_script(t, d, fb)
            t.pop("pending_redo", None)
        finally:
            save_tick(t)
        return
    save_tick(t)


def status() -> str:
    t, r = load_tick(), load_run()
    d = today().isoformat()
    day = t["days"].get(d) or {}
    rs = r["renders"].get(d) or {}
    lines = ["🎬 <b>3D short</b>", f"Aaj: {tg.esc(day.get('title', '—'))} · {day.get('status', 'abhi script nahi')}"
             + (" · 🎙 audio mil gayi" if day.get("audio") else (" · 🎙 audio ka intezaar" if day.get("status") == "scripted" and explainer() else ""))
             + (f" · render: {rs.get('status')}" if rs else ""),
             f"Script {cfg().get('script_time')} · video {cfg().get('render_time')} · library {len(library.load())} objects"]
    if t["awaiting"]:
        lines.append("🧩 Objects ka wait: " + ", ".join(t["awaiting"]))
    if t.get("topic"):
        lines.append(f"Agla topic: {tg.esc(t['topic'])}")
    return "\n".join(lines)


HELP = """
<b>3D short</b>
/short — aaj ka short (script + voiceover text) abhi banao
/voiceover — aaj ka voiceover text dobara
🎙 ElevenLabs audio yahin bhejo (voice/mp3/wav) → video banti hai
/shorttopic &lt;topic&gt; — agle short ka topic
/shortcat &lt;tech|sports|entertainment|money|science|weird|health&gt; — agle short ki category
/shortredo &lt;feedback&gt; — aaj ka script dobara
/shortrender — abhi render (audio nahi bheji to bot ki apni voice)
/objects — 3D library · /object naam [set|prop|hero] desc — naya object ka prompt
/shortstatus — status"""


# ───────────────────────────── runner side ─────────────────────────────

def run_all() -> None:
    """shorts.yml: pending object checks + requested renders."""
    failures = []
    t = load_tick()
    r = load_run()
    work = WORK_DIR / "shorts"
    for name in library.pending():
        h = library.pending_hash(name)
        if r["validations"].get(name, {}).get("hash") == h:
            continue
        try:
            _validate(name, h, r, work / f"val_{name}")
        except Exception as e:  # noqa: BLE001
            traceback.print_exc()
            r["validations"][name] = {"hash": h, "ok": [], "errors": {"all": str(e)[:1500]}, "at": time.time()}
            tg.send(f"⚠️ <b>{tg.esc(name)}</b> check fail: <code>{tg.esc(str(e))[:1500]}</code>")
        save_run(r)
    for d, day in sorted(t["days"].items(), reverse=True):  # newest day first — an old stuck day must never block today's
        if day.get("status") != "render_requested" or r["renders"].get(d, {}).get("status") in ("sent", "failed"):
            continue
        if time.time() - day.get("requested_at", time.time()) > 20 * 3600:  # 2026-12-06: yesterday's 122 s render was picked up before today's
            r["renders"].setdefault(d, {"tries": 0}).update(status="failed", error="stale (>20h) — skipped")
            save_run(r)
            tg.send(f"⏭ {d} ka purana render skip kiya (20 ghante se zyada purana). Us din ki video chahiye to us din ka script dobara bana lo.")
            continue
        rs = r["renders"].setdefault(d, {"tries": 0})
        rs["tries"] = rs.get("tries", 0) + 1
        rs["status"] = "rendering"
        save_run(r)
        try:
            render_day(d, rs, work / d, day)
            rs["status"] = "sent"
        except Exception as e:  # noqa: BLE001
            traceback.print_exc()
            failures.append(f"{d}: {e}")
            rs["error"] = str(e)[:2000]
            rs["status"] = "failed" if rs["tries"] >= 2 else "retry"
            tg.send(f"⚠️ News short render fail (try {rs['tries']}):\n<code>{tg.esc(str(e))[:2500]}</code>")
        save_run(r)
    if failures:
        raise RuntimeError("Short render failed: " + "; ".join(failures))


def _validate(name: str, h: str, r: dict, work: Path) -> None:
    from . import render

    shutil.rmtree(work, ignore_errors=True)
    work.mkdir(parents=True)
    res = render.validate_pending(name, work)
    r["validations"][name] = {"hash": h, "ok": res["ok"], "errors": res["errors"], "at": time.time()}
    for dsg, png in res["previews"].items():
        tg.send_photo(Path(png).read_bytes(), f"🧩 <b>{tg.esc(name)}</b> · {dsg} ✅")
    lines = [f"🧩 <b>{tg.esc(name)}</b>: {len(res['ok'])} design theek"]
    for dsg, err in res["errors"].items():
        lines.append(f"❌ {dsg}: <code>{tg.esc(err)[:700]}</code>")
    if res["errors"]:
        lines.append("Error wali files ka text Claude ko dikhao aur theek files prompt message ko reply karke bhejo.")
    buttons = [[(f"✅ Save {len(res['ok'])} design", f"sobj:ok:{name}"), ("❌ Reject", f"sobj:no:{name}")]] if res["ok"] else None
    tg.send("\n".join(lines), buttons=buttons)


def _fetch_user_audio(day: dict, work: Path) -> Path | None:
    """Telegram par bheji ElevenLabs audio → work/user_audio.mp3 (mono 44.1k, loudness normalised)."""
    a = day.get("audio")
    if not a:
        return None
    import subprocess

    raw = tg.download(a["file_id"], work / ("user_audio_raw" + (Path(a.get("name") or "").suffix or ".ogg")))
    out = work / "user_audio.mp3"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(raw), "-vn", "-ac", "1", "-ar", "44100",
                    "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-b:a", "160k", str(out)], check=True, timeout=180)
    return _fit_length(out, work)


def _fit_length(audio: Path, work: Path) -> Path:
    """Video must be exactly `fit_seconds` (60): speed the voice up/down a little (atempo keeps pitch) so that
    audio + tail = fit_seconds. Only within ±fit_tolerance; otherwise keep it as is and tell the user."""
    import subprocess

    from . import render, voice

    fit = float(cfg().get("fit_seconds") or 0)
    if not fit:
        return audio
    target = fit - render.TAIL
    dur = voice.duration(audio)
    ratio = dur / target  # >1 → audio too long → speed up
    tol = float(cfg().get("fit_tolerance", 0.12))
    if abs(ratio - 1) <= 0.004:
        return audio
    if abs(ratio - 1) > tol:
        tg.send(f"⚠️ Audio {round(dur, 1)} sec ki hai — 60 sec video ke liye {round(target * (1 - tol))}–{round(target * (1 + tol))} sec chahiye. "
                f"Jaisi hai waisi use kar raha hoon (video ~{round(dur + render.TAIL)} sec). Exact 60 chahiye to script chhoti/lambi karwa ke nayi audio bhejo.")
        return audio
    out = work / "user_audio_fit.mp3"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(audio), "-af", f"atempo={ratio:.5f}", "-b:a", "160k", str(out)], check=True, timeout=180)
    print(f"audio fit: {round(dur, 2)} s → {round(voice.duration(out), 2)} s (atempo {ratio:.3f})", flush=True)
    return out


def require_verified_assets(script: dict, lib: dict) -> None:
    missing = set()
    for sc in script["scenes"]:
        name = sc.get("set")
        if name:
            asset = lib.get(name) or {}
            if asset.get("kind") != "set" or not asset.get("designs"):
                missing.add(name)
        for prop in sc.get("props", []):
            name = prop.get("name")
            asset = lib.get(name) or {}
            if asset.get("kind") != "prop" or not asset.get("designs"):
                missing.add(name)
    if missing:
        raise RuntimeError("Render blocked; scene assets are missing verified generated objects: " + ", ".join(sorted(missing)))


def require_fresh_objects(script: dict, existing_names: set[str]) -> None:
    used = {sc.get("set") for sc in script["scenes"] if sc.get("set")}
    used.update(p.get("name") for sc in script["scenes"] for p in sc.get("props", []) if p.get("name"))
    reused = used & existing_names
    if reused:
        raise RuntimeError("Fresh-only render blocked; script references existing library objects: " + ", ".join(sorted(reused)))


def render_day(d: str, rs: dict, work: Path, day: dict | None = None) -> None:
    from . import render, voice

    script = _read(script_path(d), None)
    if not script:
        raise RuntimeError(f"script {d} nahi mila")
    shutil.rmtree(work, ignore_errors=True)
    work.mkdir(parents=True)
    t0 = time.time()
    made: list[str] = []
    tg.send(f"🎬 Render job shuru ({d} · {tg.esc(script.get('title', ''))[:60]}): {'audio mili ✅' if (day or {}).get('audio') else 'bot ki voice'} → 3D objects → photos → video. "
            "Har step ka update yahin aayega.")
    try:
        # is video ke NAYE 3D objects Gemini abhi likhta hai — sirf is render ke liye; video ke baad delete (kuch store nahi)
        if explainer():
            from . import objgen
            before = set(library.sync())
            require_fresh_objects(script, before)
            try:
                res = objgen.ensure_objects(script, work / "objects")
                rs["objects"] = {"made": res["made"], "failed": res["failed"]}
            finally:
                made = [o["name"] for o in script.get("new_objects", []) if o["name"] not in before and o["name"] in library.sync()]
        lib = library.sync()
        script2, notes = render.substitute(script, lib, allow_fallback=not explainer())
        if explainer():
            require_verified_assets(script2, lib)
        user_audio = _fetch_user_audio(day or {}, work)
        audio, words, engine = voice.synthesize(script2["scenes"], work, user_audio=user_audio)
        print(f"voice: {engine}, {round(voice.duration(audio), 1)} s audio, {round((time.time() - t0) / 60, 1)} min", flush=True)
        photos = {}
        try:
            from . import photos as photos_mod
            photos = photos_mod.generate_photos(script2, work)
            tg.send(f"📷 {len(photos)} photos ready — ab video render ho rahi hai (~20–45 min)." if photos else "📷 No usable photos; rendering with 3D scenes only.")
        except Exception as e:  # noqa: BLE001
            traceback.print_exc()
            print(f"photos failed: {e}", flush=True)
        out = render.render_short(script2, audio, words, d, work / f"short_{d}.mp4", photos=photos)
        rs.update({"voice": engine, "seconds": round(voice.duration(out), 1), "render_min": round((time.time() - t0) / 60, 1),
                   "notes": notes, "photos": len(photos)})
        send_video(script2, out, notes, photos_n=len(photos))
    finally:
        if made:
            from . import objgen
            objgen.cleanup(made)


def send_video(script: dict, out: Path, notes: list[str], photos_n: int | None = None) -> None:
    from .voice import duration

    path = out
    if out.stat().st_size > 48 * 1024 * 1024:  # Telegram bot limit 50 MB
        path = out.with_name(out.stem + "_tg.mp4")
        import subprocess
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(out), "-vf", "scale=720:-2", "-c:v", "libx264",
                        "-crf", "26", "-c:a", "aac", "-b:a", "128k", str(path)], check=True)
    secs = round(duration(out))
    cap = f"🎬 <b>{tg.esc(script['title'])}</b>\n{secs} sec · YouTube Shorts ready"
    if photos_n:
        cap += f"\n📷 {photos_n} photos"
    if notes:
        cap += "\n🔁 Fallback: " + tg.esc(", ".join(notes))[:400]
    tg.send_video(path, cap)
    tags = ", ".join(script.get("tags", []))
    tg.send(f"<b>Title</b>\n<code>{tg.esc(script['title'])}</code>\n\n<b>Description</b>\n<code>{tg.esc(script['description'])}</code>"
            f"\n\n<b>Tags</b>\n<code>{tg.esc(tags)}</code>")
