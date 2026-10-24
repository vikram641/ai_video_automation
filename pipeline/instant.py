"""/instant — story ke bahar ek alag reel: user clips bhejta hai (sequence mein), bot jodta hai, 1 ghante baad post.

Telegram (hourly tick ke andar, `handle_message` / `handle_button`):
    /instant  → session shuru, "clips sequence mein bhejo"
    <video>   → session mein agli clip (aane ka order = jodne ka order)
    /done     → job bana, alag workflow `instant.yml` dispatch (story wala tick kabhi block nahi hota)
    preview par ✅ Approve / ❌ Cancel; preview ko reply karke title → caption ki pehli line
    /cancel   → chalu session ya post-se-pehle wala job cancel
    /instantok → quality check fail hua job phir bhi post karo
Runner (`python -m pipeline instant`, instant.yml): clips jodo → watermark cover → QA → caption (Gemini) →
preview (Approve/Cancel + title poochho) → approval + due time tak ruko (Telegram sirf peek, offset nahi badalta)
→ FB + IG (retries). Approval runner ke time mein na aaye → 'awaiting_approval'; baad mein Approve → tick dobara chalata.

State files alag-alag owners ke (do workflows ek saath commit karein to conflict na ho):
    state/instant/session.json        tick
    state/instant/<id>.json           tick (job spec: clips, due)
    state/instant/<id>.tick.json      tick (cancel / force / dispatched_at)
    state/instant/<id>.run.json       runner (status, final_ref, posts)
"""
from __future__ import annotations

import json
import os
import shutil
import time
import traceback
from datetime import datetime, timedelta, timezone
from pathlib import Path

from . import telegram as tg
from .config import CFG, STATE_DIR, WORK_DIR

DIR = STATE_DIR / "instant"
FINAL = ("posted", "cancelled")
_RUN_START = time.time()


def _cfg() -> dict:
    return CFG.get("instant") or {}


def _read(path: Path, default):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else default


def _write(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _local(ts: float) -> str:
    from zoneinfo import ZoneInfo
    return datetime.fromtimestamp(ts, ZoneInfo(CFG["timezone"])).strftime("%I:%M %p").lstrip("0")


def session() -> dict:
    return _read(DIR / "session.json", {"collecting": False, "clips": []})


def jobs() -> list[str]:
    return sorted(p.name[:-5] for p in DIR.glob("*.json") if p.name.count(".") == 1 and p.stem != "session")


def job(jid: str) -> dict:
    return _read(DIR / f"{jid}.json", {})


def tick_side(jid: str) -> dict:
    return _read(DIR / f"{jid}.tick.json", {})


def run_side(jid: str) -> dict:
    return _read(DIR / f"{jid}.run.json", {})


def _cmd(text: str) -> str:
    return text.strip().split(" ")[0].split("@")[0].lower()


# ───────────────────────────── tick side (Telegram inbox) ─────────────────────────────

def instant_update_ids(updates: list[dict]) -> set[int]:
    """Kaunse video updates /instant session ke andar hain → Clip Pack ki bulk intake inhe na chhue."""
    on = session().get("collecting", False)
    out = set()
    for u in updates:
        m = u.get("message") or {}
        c = _cmd(m.get("text") or "")
        if c == "/instant":
            on = True
        elif c in ("/done", "/cancel"):
            on = False
        elif on and tg.video_file_id(m):
            out.add(u["update_id"])
    return out


def handle_message(msg: dict) -> bool:
    """True = ye message /instant ka tha (story flow ise na dekhe)."""
    text = (msg.get("text") or "").strip()
    c = _cmd(text) if text else ""
    s = session()
    rep = msg.get("reply_to_message") or {}
    if text and not c.startswith("/") and (rep.get("caption") or rep.get("text") or "").startswith("⚡ Instant video"):
        jid = _job_for_preview(rep.get("message_id"))
        if jid:  # preview ka reply = title (runner chal raha ho to wo pehle hi le chuka hoga)
            t = tick_side(jid)
            t["title"] = text[:200]
            _write(DIR / f"{jid}.tick.json", t)
            if run_side(jid).get("status") == "awaiting_approval":
                tg.send(f"📝 Title save: <b>{tg.esc(text[:200])}</b>\nAb ✅ Approve dabao.")
            return True
    if c == "/instant":
        _write(DIR / "session.json", {"collecting": True, "clips": [], "started": msg.get("date")})
        tg.send("⚡ <b>Instant video</b>\nAb clips <b>sequence mein</b> bhejo (pehli, doosri, teesri…) — jis order mein "
                "bhejoge usi order mein judengi.\nSab bhej do to <b>/done</b> likho. Band karna ho to /cancel.\n"
                f"Phir preview aayega → title + ✅ Approve → post /done ke {_delay_minutes()} min baad (IG + FB).")
        return True
    if s.get("collecting") and tg.video_file_id(msg):
        media = msg.get("video") or msg.get("document") or msg.get("animation") or {}
        if (media.get("file_size") or 0) > 20 * 1024 * 1024:
            tg.send("⚠️ Ye clip 20 MB se badi hai — Telegram bot itni badi file download nahi kar sakta. "
                    "Chhoti (720p/compress) karke dobara bhejo.")
            return True
        s["clips"].append({"fid": tg.video_file_id(msg), "uid": media.get("file_unique_id"), "msg": msg["message_id"]})
        _write(DIR / "session.json", s)  # har clip par message nahi — /done par ek saath
        return True
    if c == "/done" and s.get("collecting"):
        if not s["clips"]:
            tg.send("Abhi koi clip nahi aayi — pehle clips bhejo, phir /done.")
            return True
        jid = datetime.fromtimestamp(msg.get("date") or time.time(), timezone.utc).strftime("%Y%m%d-%H%M%S")
        due = max((msg.get("date") or time.time()) + _delay_minutes() * 60,
                  time.time() + int(_cfg().get("min_cancel_minutes", 15)) * 60)  # cancel ka mauka
        _write(DIR / f"{jid}.json", {"id": jid, "clips": s["clips"], "done_at": msg.get("date"), "due": due})
        _write(DIR / "session.json", {"collecting": False, "clips": []})
        tg.send(f"🎬 {len(s['clips'])} clips mil gayi — video bana raha hoon. Preview approval ke liye thodi der "
                "mein aayega (saath mein title bhi poochunga).")
        dispatch(jid)
        return True
    if c == "/cancel":
        if s.get("collecting"):
            _write(DIR / "session.json", {"collecting": False, "clips": []})
            tg.send("❌ Instant video band — jo clips aayi thi wo hata di.")
            return True
        jid = next((j for j in reversed(jobs()) if run_side(j).get("status") not in FINAL), None)
        if jid:
            cancel(jid)
            return True
    if c == "/instantok":
        jid = next((j for j in reversed(jobs()) if run_side(j).get("status") == "qa_failed"), None)
        if jid:
            t = tick_side(jid)
            t["force"] = True
            _write(DIR / f"{jid}.tick.json", t)
            tg.send("👍 Theek hai — quality warning ke bawajood post karunga.")
            dispatch(jid)
            return True
    return False


def _job_for_preview(msg_id) -> str | None:
    for j in reversed(jobs()):
        if run_side(j).get("preview_msg") == msg_id:
            return j
    return next((j for j in reversed(jobs()) if run_side(j).get("status") not in FINAL), None)


def handle_button(cq: dict) -> bool:
    data = cq.get("data", "")
    if data.startswith("instant:approve:"):
        jid = data.split(":", 2)[2]
        t = tick_side(jid)
        t["approved"] = True
        _write(DIR / f"{jid}.tick.json", t)
        st = run_side(jid).get("status")
        tg.answer_callback(cq["id"], "Pehle hi post ho chuka hai" if st == "posted" else "✅ Approve")
        if st == "awaiting_approval":  # runner wait karke band ho chuka tha → ab post ke liye dobara chalao
            tg.send("✅ Approve mil gaya — instant video post kar raha hoon.")
            dispatch(jid)
        return True
    if not data.startswith("instant:cancel:"):
        return False
    jid = data.split(":", 2)[2]
    if run_side(jid).get("status") == "posted":
        tg.answer_callback(cq["id"], "Ye pehle hi post ho chuka hai")
    else:
        tg.answer_callback(cq["id"], "Cancel kar diya")
        cancel(jid)
    return True


def cancel(jid: str) -> None:
    t = tick_side(jid)
    if t.get("cancelled"):
        return
    t["cancelled"] = True
    _write(DIR / f"{jid}.tick.json", t)
    if run_side(jid).get("status") != "cancelled":  # runner ne pehle hi bata diya ho to dobara nahi
        tg.send("❌ Instant video cancel — post nahi hoga.")


def dispatch(jid: str) -> None:
    """Alag workflow chalao (story ka tick usse block nahi hota)."""
    t = tick_side(jid)
    t["dispatched_at"] = time.time()
    _write(DIR / f"{jid}.tick.json", t)
    if os.environ.get("PIPELINE_SANDBOX") or not os.environ.get("GITHUB_ACTIONS"):
        return  # local: `python -m pipeline instant` khud chalao
    # Yahin se dispatch kiya to runner tick ke state commit se PEHLE ka repo dekhta hai (job file nahi milti —
    # 2026-10-24 ko 0.4 s mein khaali chal ke band hua). Isliye sirf marker; tick.yml commit ke BAAD dispatch karta hai.
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    (WORK_DIR / "instant_dispatch").write_text(jid)


def ensure_running() -> None:
    """Har tick: koi job adhoora hai aur runner 2 ghante se nahi chala (crash/timeout) → dobara dispatch."""
    for jid in jobs():
        if run_side(jid).get("status") in FINAL or tick_side(jid).get("cancelled"):
            continue
        if run_side(jid).get("status") == "qa_failed" and not tick_side(jid).get("force"):
            continue
        if run_side(jid).get("status") == "awaiting_approval" and not tick_side(jid).get("approved"):
            continue
        if time.time() - tick_side(jid).get("dispatched_at", 0) > 110 * 60:
            dispatch(jid)


def _delay_minutes() -> int:
    return int(_cfg().get("delay_minutes", 60))


# ───────────────────────────── runner side ─────────────────────────────

def build(clips: list[Path], workdir: Path, out: Path) -> Path:
    """Clips ko 1080x1920/30fps mein laao, chhote crossfade se jodo, Flow ka ✦ mitao + pokopeai likho."""
    from . import overlays, video

    vcfg = CFG["video"]
    W, H, fps = vcfg["width"], vcfg["height"], vcfg["fps"]
    fade = float(_cfg().get("transition_seconds", 0.3))
    workdir.mkdir(parents=True, exist_ok=True)
    norms, durs = [], []
    for i, clip in enumerate(clips):
        n = workdir / f"norm_{i:02d}.mp4"
        d = video.video_duration(clip) or video.duration_of(clip)
        audio = ["-i", str(clip)] if video.has_audio(clip) else ["-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo"]
        amap = "0:a" if video.has_audio(clip) else "1:a"
        cmd = ["ffmpeg", "-y", "-i", str(clip)]
        if not video.has_audio(clip):
            cmd += audio
        cmd += ["-map", "0:v", "-map", amap,
                "-vf", f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},fps={fps},setsar=1",
                "-af", "aresample=44100,apad", "-ac", "2", "-t", f"{d:.3f}",
                "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "160k", str(n)]
        video.run(cmd)
        norms.append(n)
        durs.append(video.video_duration(n))

    fade = min([fade] + [d / 3 for d in durs])
    cmd = ["ffmpeg", "-y"]
    for n in norms:
        cmd += ["-i", str(n)]
    filters, v, a, offset = [], "0:v", "0:a", 0.0
    for i in range(1, len(norms)):
        offset += durs[i - 1] - fade
        filters.append(f"[{v}][{i}:v]xfade=transition=fade:duration={fade:.3f}:offset={offset:.3f}[v{i}]")
        filters.append(f"[{a}][{i}:a]acrossfade=d={fade:.3f}[a{i}]")
        v, a = f"v{i}", f"a{i}"

    badge = vcfg.get("clip_badge") or {}
    spot = None
    if badge.get("enabled"):
        spot = (video.detect_watermark(norms) if badge.get("auto", True) and len(norms) > 1 else None) \
            or (int(badge["x"]), int(badge["y"]), 64)
        cx, cy, size = spot
        pad = max(int(size * 0.35), 10)
        x, y = max(cx - size // 2 - pad, 1), max(cy - size // 2 - pad, 1)
        w, h = min(size + 2 * pad, W - x - 1), min(size + 2 * pad, H - y - 1)
        filters.append(f"[{v}]delogo=x={x}:y={y}:w={w}:h={h}[dl]")
        mark, mw, mh = overlays.render(CFG["page_name"], workdir / "mark.png", 34, color=(255, 255, 255, 200), stroke=2)
        cmd += ["-i", str(mark)]
        mx, my = min(max(cx - mw // 2, 10), W - mw - 10), min(max(cy - mh // 2, 10), H - mh - 10)
        filters.append(f"[dl][{len(norms)}:v]overlay={mx}:{my}[mk]")
        v = "mk"
    filters.append(f"[{v}]format=yuv420p[vout]")
    total = sum(durs) - fade * (len(durs) - 1)
    cmd += ["-filter_complex", ";".join(filters), "-map", "[vout]", "-map", f"[{a}]" if len(norms) > 1 else "0:a",
            "-t", f"{total:.3f}", "-c:v", "libx264", "-preset", "medium", "-crf", "21",
            "-maxrate", str(vcfg.get("max_bitrate", "6M")), "-bufsize", "12M", "-r", str(fps),
            "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(out)]
    video.run(cmd)
    return out


def caption_for(final: Path) -> str:
    """Gemini video dekh ke Hinglish caption + hashtags. Fail ho to simple caption."""
    tags = CFG.get("series_hashtag", "#pokopeai")
    try:
        from google.genai import types

        from . import gemini
        f = gemini.client().files.upload(file=str(final))
        for _ in range(30):
            f = gemini.client().files.get(name=f.name)
            if getattr(f.state, "name", str(f.state)) != "PROCESSING":
                break
            time.sleep(4)
        prompt = ("This is a short AI-generated vertical reel for the Instagram/Facebook page "
                  f"'{CFG['page_name']}' (Indian audience). Write a catchy Hinglish (Roman Hindi) caption: one hook "
                  "line, one short line about what happens, a question to drive comments, then exactly 5 relevant "
                  "viral hashtags. Return JSON {\"caption\": \"...\", \"hashtags\": [\"#a\", ...]}.")
        r = gemini.generate([f, prompt], types.GenerateContentConfig(response_mime_type="application/json"),
                            validate=lambda t: json.loads(t)["caption"])
        d = json.loads(r.text)
        hs = [h if h.startswith("#") else f"#{h}" for h in d.get("hashtags", [])][:5]
        if tags not in hs:
            hs = hs[:4] + [tags]
        return f"{d['caption'].strip()}\n\n{' '.join(hs)}\n\n🤖 AI-generated video"
    except Exception:  # noqa: BLE001
        traceback.print_exc()
        return f"Ye dekho 👀 Pasand aaya to share karo!\n\n{tags} #aivideo #reels #viral #trending\n\n🤖 AI-generated video"


def _peek(jid: str, preview_msg: int | None) -> dict:
    """Telegram updates sirf dekho (offset aage nahi badhta — tick baad mein inhe normally process karega).
    Returns {"cancel": bool, "approve": bool, "title": str | None} + tick ki likhi flags."""
    from .state import load_global
    t = tick_side(jid)
    ev = {"cancel": bool(t.get("cancelled")), "approve": bool(t.get("approved")), "title": t.get("title")}
    try:
        ups = tg.get_updates(load_global().get("telegram_offset", 0), drain=False)
    except Exception:  # noqa: BLE001
        return ev
    for u in ups:
        cq = u.get("callback_query") or {}
        m = u.get("message") or {}
        if cq.get("data") == f"instant:cancel:{jid}":
            ev["cancel"] = True
        if cq.get("data") == f"instant:approve:{jid}":
            ev["approve"] = True
        if str((m.get("chat") or {}).get("id")) != str(tg.chat_id()):
            continue
        text = (m.get("text") or "").strip()
        if _cmd(text) == "/cancel":
            ev["cancel"] = True
        elif text and not text.startswith("/") and preview_msg and \
                (m.get("reply_to_message") or {}).get("message_id") == preview_msg:
            ev["title"] = text[:200]
    return ev


def _stage(rs: dict, final: Path, due: float) -> None:
    """Approve ke baad, post time se pehle: FB scheduled upload + IG processing. Title baad mein aaye to staged
    caption purana hoga — isliye title ke bina stage tabhi jab due 12 min se zyada door ho (title ka mauka)."""
    from . import video
    from .publish import meta

    caption = f"{rs['title']}\n\n{rs['caption']}" if rs.get("title") and not rs["caption"].startswith(rs["title"]) \
        else rs["caption"]
    st = rs.setdefault("staged", {"caption": caption})
    try:
        st["facebook"] = meta.facebook_reel(final, caption, publish_at=int(due))
    except Exception:  # noqa: BLE001
        traceback.print_exc()
    try:
        st["ig_container"] = meta.instagram_prepare(video.ig_safe(final), caption)
    except Exception:  # noqa: BLE001
        traceback.print_exc()


def run_job(jid: str) -> None:
    from . import dedupe, qa, storage, video
    from .publish import meta

    spec, rs = job(jid), run_side(jid)
    path = DIR / f"{jid}.run.json"
    save = lambda: _write(path, rs)  # noqa: E731
    if rs.get("status") in FINAL:
        return
    work = WORK_DIR / "instant" / jid
    final = work / "final.mp4"
    tag = storage.release_tag("instant")

    if tick_side(jid).get("cancelled"):
        rs["status"] = "cancelled"
        return save()

    if not final.exists() and rs.get("final_ref"):
        storage.fetch(rs["final_ref"], final)
    if not final.exists():
        clips, sigs, dups = [], {}, []
        for i, c in enumerate(spec["clips"], start=1):
            p = work / f"in_{i:02d}.mp4"
            if not p.exists():
                tg.download(c["fid"], p)
            sg = dedupe.signature(p)
            dup = dedupe.find_duplicate(sg, sigs)
            if dup:  # same clip do baar bheji → ek hi baar lagao
                dups.append(f"Clip {i} = Clip {dup} (do baar aayi, ek hi lagayi)")
                continue
            sigs[str(i)] = sg
            clips.append(p)
        build(clips, work / "build", final)
        problems = qa.check(final, {i: p for i, p in enumerate(clips)}, list(range(len(clips))))
        rs.update({"clips_used": len(clips), "dups": dups, "qa_problems": problems})
        rs["final_ref"] = storage.put(final, tag, f"{jid}_final.mp4")
        save()

    if rs.get("qa_problems") and not tick_side(jid).get("force"):
        if rs.get("status") != "qa_failed":
            rs["status"] = "qa_failed"
            save()
            tg.send("🛑 <b>Instant video post nahi hogi — quality check fail</b>\n"
                    + "\n".join(f"• {tg.esc(x)}" for x in rs["qa_problems"])
                    + "\n\nClips theek karke /instant se dobara bhejo. Ye galat alarm hai to /instantok bhejo.")
            tg.send_video(video.preview_copy(final), "Ye bani thi (check ke liye)")
        return

    if not rs.get("caption"):
        rs["caption"] = caption_for(final)
        save()
    due = spec["due"]
    if not rs.get("previewed"):
        note = ("\n" + "\n".join(f"• {tg.esc(d)}" for d in rs.get("dups", []))) if rs.get("dups") else ""
        sent = tg.send_video(
            video.preview_copy(final),
            f"⚡ <b>Instant video — preview</b> ({rs.get('clips_used')} clips){note}\n\n"
            f"📝 <b>Title kya rakhna hai?</b> Is message ko <b>reply</b> karke title likho (caption ki pehli line "
            f"banegi). Na likho to neeche wala AI caption jayega.\n"
            f"✅ <b>Approve</b> dabao → post <b>{_local(due)}</b> par (IG + FB). Nahi chahiye to ❌ Cancel.\n\n"
            f"Caption:\n{tg.esc(rs['caption'])[:600]}",
            buttons=[[("✅ Approve", f"instant:approve:{jid}"), ("❌ Cancel", f"instant:cancel:{jid}")]])
        rs.update({"previewed": True, "status": "waiting", "preview_msg": (sent or {}).get("message_id")})
        save()

    # approval + title ka intezaar, phir due time tak (beech mein cancel → ruk jao)
    deadline = _RUN_START + int(_cfg().get("approval_wait_minutes", 100)) * 60
    while True:
        ev = _peek(jid, rs.get("preview_msg"))
        if ev["cancel"]:
            rs["status"] = "cancelled"
            save()
            tg.send("❌ Instant video cancel — post nahi hoga.")
            return
        if ev["title"] and ev["title"] != rs.get("title"):
            rs["title"] = ev["title"]
            if rs.get("staged"):  # purane caption ke saath scheduled tha → hatao, naye caption se dobara
                from .publish import meta
                if rs["staged"].get("facebook"):
                    try:
                        meta.delete_video(rs["staged"]["facebook"])
                    except Exception:  # noqa: BLE001
                        traceback.print_exc()
                rs.pop("staged")
            save()
            tg.send(f"📝 Title save: <b>{tg.esc(rs['title'])}</b>"
                    + ("" if ev["approve"] or rs.get("approved") else "\nAb ✅ Approve dabao."))
        if ev["approve"] and not rs.get("approved"):
            rs.update({"approved": True, "status": "approved"})
            save()
            tg.send("✅ Approve mil gaya — " + (f"post <b>{_local(due)}</b> par hoga." if time.time() < due
                                               else "abhi post kar raha hoon."))
        if rs.get("approved") and time.time() >= due:
            break
        if rs.get("approved") and not rs.get("staged") and due - time.time() > 12 * 60:
            _stage(rs, final, due)  # FB ko due par khud post karne do + IG processing abhi — due par sirf publish
            save()
        if not rs.get("approved") and time.time() > deadline:  # runner ka time khatam — Approve par tick dobara chalayega
            rs["status"] = "awaiting_approval"
            save()
            tg.send("⏳ Instant video abhi approve nahi hui — jab ✅ Approve dabaoge tab post ho jayegi.")
            return
        time.sleep(15)
    if rs.get("title"):
        rs["caption"] = f"{rs['title']}\n\n{rs['caption']}" if not rs["caption"].startswith(rs["title"]) else rs["caption"]
        save()

    pub = CFG["publish"]
    posts, attempts = rs.setdefault("posts", {}), rs.setdefault("attempts", {})
    tries, wait = int(pub.get("retries_per_run", 6)), int(pub.get("retry_wait_seconds", 300))
    ig_video = None

    def instagram():
        nonlocal ig_video
        cid = staged.pop("ig_container", None)
        if cid:
            try:
                return meta.instagram_publish(cid)
            except Exception:  # noqa: BLE001
                traceback.print_exc()
        ig_video = ig_video or video.ig_safe(final)
        return meta.instagram_reel(ig_video, rs["caption"],
                                   fallback_url=meta.facebook_source(posts["facebook"]) if posts.get("facebook") else None)

    staged = rs.get("staged") or {}

    def facebook():
        if staged.get("facebook"):
            return staged["facebook"]
        return meta.facebook_reel(final, rs["caption"])

    for platform, fn in (("facebook", facebook), ("instagram", instagram)):
        if not pub.get(platform) or platform in posts:
            continue
        for attempt in range(tries):
            attempts[platform] = attempts.get(platform, 0) + 1
            try:
                posts[platform] = fn()
                break
            except Exception as e:  # noqa: BLE001
                traceback.print_exc()
                if attempt == 0:
                    tg.send(f"❌ Instant video: {platform} fail — har {wait // 60} min par dobara try kar raha hoon.\n"
                            f"<code>{tg.esc(str(e))[:600]}</code>")
                if attempt < tries - 1:
                    time.sleep(wait)
            finally:
                save()
    wanted = [p for p in ("facebook", "instagram") if pub.get(p)]
    if all(p in posts for p in wanted):
        rs["status"] = "posted"
        tg.send("🚀 <b>Instant video post ho gaya!</b>\n" + "\n".join(f"• {p}: {posts[p]}" for p in wanted))
    else:
        rs["status"] = "partial" if posts else "failed"
        tg.send("⚠️ Instant video abhi " + ", ".join(p for p in wanted if p not in posts)
                + " par nahi gaya — thodi der mein runner dobara try karega.")
    save()
    shutil.rmtree(work / "build", ignore_errors=True)


def run_all() -> None:
    """instant.yml entry: har adhoora job (cancel/posted nahi) chalao."""
    for jid in jobs():
        try:
            run_job(jid)
        except Exception as e:  # noqa: BLE001
            traceback.print_exc()
            rs = run_side(jid)
            rs["status"] = rs.get("status") if rs.get("status") in FINAL else "failed"
            _write(DIR / f"{jid}.run.json", rs)
            tg.send(f"⚠️ Instant video error:\n<code>{tg.esc(str(e))[:1500]}</code>")
