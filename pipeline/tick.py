"""The scheduler brain. `tick()` runs every hour and is idempotent:
it looks at the clock + saved state and does whatever is due.

  1. Telegram messages padho (commands, clips, character photos)
  2. Story nahi hai / khatam hone wali hai → nayi 7-part story likho, approval ke liye bhejo
  3. prepare_time ke baad → aaj ke scenes ki images + Kling prompts Telegram par bhejo
  4. Saari clips aa gayi (ya clip_deadline nikal gayi) → reel assemble karo, preview bhejo
  5. publish_time ke baad → Instagram + Facebook + YouTube par post karo
"""
from __future__ import annotations

import random
import time
import traceback
from datetime import datetime, timedelta
from pathlib import Path

import yaml

from . import characters, clippack, imagepack, images, instant, storage, story as story_mod, telegram as tg, video
from .config import ASSETS_DIR, CFG, CHARACTERS_DIR, WORK_DIR, is_past, now, today
from .shorts import flow as shorts
from .state import Story, all_stories, latest_story, load_global, save_global, story_for

HELP = """<b>Commands</b>
/status — aaj kya chal raha hai
/ok — agli story approve
/redo <i>feedback</i> — agli story dobara likho (jaise: /redo ending aur emotional karo)
/theme <i>text</i> — agli story ka idea pehle se de do (jaise: /theme college ragging)
/cast shera tiger — agli story mein kaun aayega
/setchar <i>naam</i> [look] — photo ke caption mein likho, character ki reference image badal jayegi
/redoscene <i>N</i> — aaj ka scene N dobara banao
/skip — aaj post mat karo, part kal chala jayega
/prompts — aaj ke scenes ke strict Flow prompts dobara bhejo
/postnow — abhi post karo (jo clips nahi aayi wo scenes image-motion se)

<b>Clip bhejna:</b> scene wale message ko <b>reply</b> karke video bhejo (ya caption mein scene number likho)."""


# ───────────────────────────── entry point ─────────────────────────────

def tick() -> None:
    g = load_global()
    try:
        process_updates(g)
        save_global(g)
        for step in (shorts.pre_tick, shorts.tick_step):  # 3D news short — story flow ko kabhi block na kare
            try:
                step()
            except Exception as e:  # noqa: BLE001
                traceback.print_exc()
                tg.send(f"⚠️ News short error:\n<code>{tg.esc(str(e))[:2000]}</code>")
        try:
            instant.ensure_running()  # /instant job adhoora + runner nahi chala → dobara chalao
        except Exception:  # noqa: BLE001
            traceback.print_exc()
        ensure_stories(g)
        save_global(g)
        for st, pn in _overdue_post_now(g):  # tareekh nikal gayi par user ne /postnow kiya → abhi post
            handle_today(g, st, pn)
        try:
            retry_pending_platforms(g)  # jo platform pehle fail hua, post hone tak har run mein
        except Exception:  # noqa: BLE001
            traceback.print_exc()
        catch_up(g)
        s = story_for(g, today())
        if s:
            try:
                handle_today(g, s)
            except images.QuotaExceeded:
                _quota_notice(g)
    except Exception as e:  # noqa: BLE001 — bot ko batao, phir fail karo taaki Actions mein dikhe
        traceback.print_exc()
        try:
            tg.send(f"⚠️ Pipeline error:\n<code>{tg.esc(str(e))[:3000]}</code>")
        except Exception:  # noqa: BLE001
            pass
        raise
    finally:
        save_global(g)


def _overdue_post_now(g: dict) -> list[tuple[Story, int]]:
    out = []
    for st in all_stories(g):
        for key, ps in st.state.get("parts", {}).items():
            n = int(key)
            if ps.get("post_now") and not ps.get("published") and st.start + timedelta(days=n - 1) < today():
                out.append((st, n))
    return out


def catch_up(g: dict) -> None:
    """Pichhle din ka koi part post nahi hua (scenes bane hi nahi / run nahi chala) → story khisakao,
    taaki chhoota hua part aaj jaye aur series ka order na toote."""
    d = today()
    for s in sorted(all_stories(g), key=lambda x: x.start):
        for n in range(1, s.num_parts + 1):
            when = s.start + timedelta(days=n - 1)
            if when >= d:
                return
            pstate = s.state["parts"].get(str(n), {})
            if not pstate.get("published") and not pstate.get("post_now"):
                shift = (d - when).days
                for other in all_stories(g):
                    if other.start >= s.start:
                        other.state["start_date"] = (other.start + timedelta(days=shift)).isoformat()
                        other.save()
                tg.send(f"⏩ Part {n} pichhle din post nahi ho paya — ab <b>aaj</b> jayega. "
                        f"Story {shift} din aage khisak gayi.")
                return


def _quota_notice(g: dict) -> None:
    if g.get("quota_notice") == today().isoformat():
        return
    g["quota_notice"] = today().isoformat()
    tg.send("⚠️ <b>Cloudflare ki aaj ki free image limit khatam</b> (10,000 neurons).\n"
            "Scenes abhi nahi ban sakte — har ghante phir try hoga; limit 5:30 AM IST par reset hoti hai.\n"
            "Aaj scenes nahi bane to ye part kal jayega (story khisak jayegi).")


# ───────────────────────────── stories ─────────────────────────────

def ensure_stories(g: dict) -> None:
    redo = g.pop("pending_redo", None)
    if redo:
        _regenerate(g, Story(redo["story_id"]), redo["feedback"])

    latest = latest_story(g)
    d = today()
    req = g.get("idea_request")
    if latest is None:
        # pehli story: turant poochho, 2 ghante jawab ka wait
        ask = True
        deadline = bool(req) and now() >= datetime.fromisoformat(req["asked_at"]) + timedelta(hours=2)
    else:
        days_left = (latest.end - d).days
        ask = days_left <= 2 and (days_left < 2 or is_past("story_time"))          # part 5 ke din
        deadline = days_left < 0 or (days_left <= 1 and (days_left < 1 or is_past("story_time")))  # part 6
        if not ask:
            return

    if not req and not g.get("theme"):
        _ask_for_idea(g, latest)
        return
    if req and not (req.get("answer") or g.get("theme") or deadline):
        return  # jawab ka wait

    if latest is None:
        start = d if not is_past("publish_time") else d + timedelta(days=1)
    else:
        start = max(latest.end + timedelta(days=1), d if not is_past("publish_time") else d + timedelta(days=1))
    theme = g.get("theme") or (req or {}).get("answer")

    cast = characters.load_cast(g.get("cast"))
    tg.send(f"✍️ Nayi story likh raha hoon… (cast: {', '.join(c.name for c in cast)})"
            + (f"\n💡 Idea: <i>{tg.esc(theme)}</i>" if theme else "\n💡 Idea: meri marzi (tumhara jawab nahi aaya)"))
    data = story_mod.write_story(cast, theme)
    data["cast"] = [c.slug for c in cast]
    data["idea"] = theme
    sid = f"{start.isoformat()}_{story_mod.slugify(data['title'])}"
    Story.create(sid, data, start)
    g.pop("idea_request", None)  # idea tabhi "use" hua jab story sach mein ban gayi
    characters.snapshot(data["cast"], Story(sid).dir)  # characters is story ke liye freeze
    st = Story(sid)
    st.data["side_cast"] = characters.add_side_cast(st.dir, data.get("side_characters"))
    st.save()
    g["stories"].append(sid)
    g["theme"] = None  # theme ek story ke liye tha
    save_global(g)
    _send_for_approval(Story(sid))


def _ask_for_idea(g: dict, latest: Story | None) -> None:
    cast = characters.load_cast(g.get("cast"))
    done = [Story(sid).data.get("title", "") for sid in g["stories"][-6:]]
    try:
        ideas = story_mod.suggest_ideas(cast, done)
    except Exception:  # noqa: BLE001 — ideas na bhi bane to sawaal to poochna hai
        traceback.print_exc()
        ideas = []
    when = (f"Part 1 post hoga <b>{(latest.end + timedelta(days=1)).strftime('%d %b')}</b> se. "
            f"Jawab nahi aaya to kal {CFG['schedule']['story_time']} baje main khud chun lunga."
            if latest else "Jawab nahi aaya to 2 ghante baad main khud chun lunga.")
    tg.send("💡 <b>Agli story ka idea kya rakhein?</b> (is hafte ke trends ke hisaab se)\n"
            "Har idea ke neeche <b>✅ Ye wala</b> dabao — ya apna idea likh ke bhejo.\n" + when)
    for n, i in enumerate(ideas, 1):
        tg.send(_idea_text(n, i), buttons=[[("✅ Ye wala", f"idea:{n}")]])
    tg.send("Koi idea pasand nahi aaya?", buttons=[[("✍️ Apna idea dunga", "idea:own")],
                                                  [("🔄 5 naye ideas", "idea:more")]])
    g["idea_request"] = {"asked_at": now().isoformat(), "ideas": [i["idea"] for i in ideas],
                         "details": ideas, "answer": None}


def _idea_text(n: int, i: dict) -> str:
    lines = [f"<b>{n}.</b> {tg.esc(i['idea'])}"]
    if i.get("trend"):
        lines.append(f"📈 <i>{tg.esc(i['trend'])}</i>")
    chars = i.get("characters") or []
    if chars:
        old = [c["name"] for c in chars if not c.get("new")]
        new = [c for c in chars if c.get("new")]
        if old:
            lines.append("👥 " + ", ".join(tg.esc(x) for x in old))
        for c in new:
            lines.append(f"🆕 <b>{tg.esc(c['name'])}</b> ({tg.esc(c.get('species', ''))}) — {tg.esc(c.get('role', ''))}")
    return "\n".join(lines)


def _choose_idea(g: dict, n: int | None, text: str | None) -> str:
    """Idea select: cast set karo, naye characters bana do. Returns confirmation text."""
    req = g["idea_request"]
    details = req.get("details") or []
    if n is not None and 1 <= n <= len(details):
        pick = details[n - 1]
        req["answer"] = pick["idea"]
        cast, created = [], []
        for c in pick.get("characters") or []:
            slug = story_mod.slugify(c["name"])
            if c.get("new") and not (CHARACTERS_DIR / slug / "character.yaml").exists():
                _create_character(slug, c)
                created.append(c["name"])
            if (CHARACTERS_DIR / slug / "character.yaml").exists():
                cast.append(slug)
        if cast:
            g["cast"] = cast
        extra = f"\n🆕 Naye characters bana diye: {', '.join(created)} (reference image pehle scene se pehle banegi)" if created else ""
        return f"👍 Pakka! Idea {n}:\n<i>{tg.esc(pick['idea'])}</i>{extra}"
    req["answer"] = text
    return f"👍 Pakka! Agli story is idea par:\n<i>{tg.esc(text or '')}</i>"


def _create_character(slug: str, c: dict) -> None:
    female = str(c.get("gender", "")).lower().startswith("f")
    folder = CHARACTERS_DIR / slug
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "character.yaml").write_text(yaml.safe_dump({
        "name": c["name"], "species": c.get("species", ""),
        "look": c.get("look") or f"Anthropomorphic {c.get('species', 'animal')} with a human body, Indian everyday clothes",
        "personality": c.get("role", ""),
        "voice": "hi-IN-SwaraNeural" if female else "hi-IN-MadhurNeural",
        "pitch": "+0Hz", "gemini_voice": "Kore" if female else "Fenrir",
    }, allow_unicode=True, sort_keys=False), encoding="utf-8")


def _regenerate(g: dict, s: Story, feedback: str) -> None:
    main = s.data.get("cast") or []
    cast = [c for c in characters.load_story_cast(s.dir, main) if c.slug in main]  # side characters naye aayenge
    tg.send("✍️ Feedback ke saath story dobara likh raha hoon…")
    history = [*s.data.get("feedback_history", []), feedback]  # pichhle saare feedback bhi lagu rahein
    combined = " | ".join(f"({i}) {f}" for i, f in enumerate(history, 1))
    data = story_mod.write_story(cast, s.data.get("idea"), combined)
    used = {n for p in data["parts"] for sc in p["scenes"] for n in sc.get("characters", [])}
    used |= {d.get("speaker") for p in data["parts"] for sc in p["scenes"] for d in sc.get("dialogue", [])}
    main = [c.slug for c in cast if c.name in used]  # feedback ne jinhe hataya wo cast se bahar
    data["cast"] = main
    data["feedback_history"] = history
    data["idea"] = s.data.get("idea")
    s.data = data
    s.state.update({"approved": False, "parts": {}})
    s.state.pop("image_pack", None)
    s.data["side_cast"] = characters.add_side_cast(s.dir, data.get("side_characters"))
    tg.send("📝 Lagu feedback:\n" + "\n".join(f"• {tg.esc(f)}" for f in history))
    s.save()
    _send_for_approval(s)


def _send_for_approval(s: Story) -> None:
    tg.send(
        story_mod.summary_text(s.data)
        + f"\n\n🗓 Part 1 post hoga: <b>{s.start.strftime('%d %b')}</b>"
        + "\n\n🔄 Badlav chahiye? <code>/redo</code> <i>feedback</i> likh ke bhejo"
        + f"\n(Reply nahi kiya to {CFG['schedule']['prepare_time']} baje auto-approve ho jayegi)",
        buttons=[[("✅ Approve", "story:ok")]],
    )


def _pending_story(g: dict) -> Story | None:
    """Story jo abhi shuru nahi hui (approve/redo isi par lagta hai)."""
    s = latest_story(g)
    if s and not any(p.get("prepared") for p in s.state["parts"].values()):
        return s
    return None


# ───────────────────────────── today's part ─────────────────────────────

def handle_today(g: dict, s: Story, n: int | None = None) -> None:
    n = n or s.part_number_on(today())
    part = s.part(n)
    ps = s.part_state(n)
    cast = characters.load_story_cast(s.dir, s.data.get("cast"), s.data.get("side_cast"))

    if not ps.get("prepared") and (is_past("prepare_time") or ps.get("post_now")):
        if not s.state["approved"]:
            s.state["approved"] = True
            tg.send("ℹ️ Story auto-approve ho gayi.")
        _send_image_pack(s)
        prepare_part(s, n, part, ps, cast)

    scene_ids = [sc["id"] for sc in part["scenes"]]
    missing = [i for i in scene_ids if str(i) not in ps["clips"]]
    if ps.get("prepared") and ps.get("remind") and is_past("prepare_time"):
        ps["remind"] = False
        s.save()
        tg.send(f"🔁 <b>Part {n}/{s.num_parts} aaj post hoga</b> (kal clips nahi aayi thi).\n"
                f"Scenes upar wale messages mein hain. Bachi hui clips: scene {', '.join(map(str, missing))} "
                f"— scene message ko reply karke bhejo. Deadline {CFG['schedule']['clip_deadline']}.")
        if s.state.get("clip_pack") is not None:
            clippack.send_missing(s, n, missing)

    if ps.get("prepared") and not ps.get("published") and not ps.get("post_now") and missing and (
        ps.get("skip") or is_past("clip_deadline")
    ):
        return postpone(g, s, n, ps, missing)

    if ps.get("prepared") and not ps.get("assembled") and (not missing or ps.get("post_now")):
        final = assemble(s, n, part, ps, cast)
        # 🔍 Quality gate — galat video kabhi preview/post tak na pahunche
        media_dir = WORK_DIR / s.id / f"part{n}_media"
        local = {int(k): media_dir / f"clip_{k}.mp4" for k in ps["clips"] if (media_dir / f"clip_{k}.mp4").exists()}
        from . import qa
        problems = [] if ps.get("qa_override") else qa.check(
            final, local, scene_ids,
            # /postnow = user ne jaan-boojh ke adhoori clips se post maanga → missing check skip, baaki checks chalu
            registered=set(scene_ids) if ps.get("post_now") else {int(k) for k in ps["clips"]})
        ps["qa_problems"] = problems
        if problems:
            ps["assembled"] = True  # clips badlenge to dobara banega
            s.save()
            tg.send(f"🛑 <b>Part {n} ka preview roka — quality check fail</b>\n"
                    + "\n".join(f"• {tg.esc(x)}" for x in problems)
                    + "\n\nGalat clip ki jagah sahi clip bhejo (caption mein CLIP number) — reel apne aap dobara banegi."
                    "\nAgar ye galat alarm hai to /qaok bhejo.")
            return
        try:  # jo preview approve hoga wahi exact file post hogi
            ps["final_ref"] = storage.put(final, storage.release_tag(s.id), f"part{n}_final.mp4")
        except Exception:  # noqa: BLE001
            traceback.print_exc()
        note = "saari clips ke saath ✅ quality check pass" if not missing else f"scene {', '.join(map(str, missing))} auto-motion se"
        when = (f"✅ Pasand hai to neeche <b>Approve</b> dabao — post <b>{CFG['schedule']['publish_time']}</b> baje jayega. "
                "Abhi turant chahiye to /postnow"
                if CFG["publish"].get("require_approval")
                else f"Post hoga {CFG['schedule']['publish_time']} baje. Abhi chahiye to /postnow")
        tg.send_video(video.preview_copy(final), f"🎬 <b>Preview — Part {n}/{s.num_parts}</b> ({note})\n{when}",
                      buttons=[[(f"✅ Approve ({CFG['schedule']['publish_time']} par post)", "post:approve")]])
        if not CFG["publish"].get("youtube"):
            tg.send(f"▶️ <b>YouTube (manual upload)</b>\nTitle:\n<code>{tg.esc(part['youtube_title'])}</code>\n\n"
                    f"Description:\n<code>{tg.esc(part['youtube_description'])}\n\n🤖 AI-generated story</code>\n\n"
                    f"Tags:\n<code>{tg.esc(', '.join(part.get('youtube_tags', [])))}</code>")
        ps["assembled"] = True
        s.save()

    # ✅ Approve → publish_time (7:30 PM) par; /postnow → turant; approval off → publish_time par
    approved = ps.get("approved_post") or not CFG["publish"].get("require_approval")
    qa_ok = not ps.get("qa_problems") or ps.get("qa_override")
    ready = ps.get("assembled") and not ps.get("published") and qa_ok
    secs = _seconds_to_publish()
    lead = int(CFG["schedule"].get("stage_minutes", 45)) * 60
    if ready and approved and not ps.get("post_now") and 0 < secs <= lead and not ps.get("staged"):
        stage(s, n, part, ps, cast)  # 6:47 run: FB 7:30 par schedule + IG processing pehle se — post time par sirf publish
    # 7:28 wala run (cron-job.org) publish_time se ~2 min pehle aata hai → thoda ruk ke theek 7:30 par
    if ready and (ps.get("post_now") or (approved and secs <= 180)):
        if not ps.get("post_now") and secs > 0:
            time.sleep(secs)
        publish(g, s, n, part, ps, cast)


def postpone(g: dict, s: Story, n: int, ps: dict, missing: list[int]) -> None:
    """Clips nahi aayi → aaj post nahi. Ye story (aur aage wali stories) 1 din khisak jaati hain,
    taaki series ka order na toote. Aayi hui clips save rehti hain."""
    for other in all_stories(g):
        if other.id != s.id and other.start > s.start:
            other.state["start_date"] = (other.start + timedelta(days=1)).isoformat()
            other.save()
    s.state["start_date"] = (s.start + timedelta(days=1)).isoformat()
    ps.update({"skip": False, "remind": True})
    s.save()
    got = len(ps["clips"])
    tg.send(f"⏸ <b>Aaj post nahi hoga.</b> Part {n} ki {len(missing)} clip(s) baaki hain "
            f"(scene {', '.join(map(str, missing))}).\n"
            f"Part {n} ab kal {CFG['schedule']['publish_time']} baje jayega, poori story 1 din aage khisak gayi."
            + (f"\nJo {got} clip(s) aa chuki hain wo save hain." if got else ""))


def prepare_part(s: Story, n: int, part: dict, ps: dict, cast) -> None:
    total = len(part["scenes"])
    if s.state.get("clip_pack") is not None:  # weekly mode: clips pehle se Clip Pack se
        ps["clips"].update(clippack.clips_for_part(s, n))
        for sc in part["scenes"]:
            ps["images"].setdefault(str(sc["id"]), imagepack.scene_image(s, n, sc["id"]) or "")
        ps["prepared"] = True
        s.save()
        missing = [sc["id"] for sc in part["scenes"] if str(sc["id"]) not in ps["clips"]]
        items = {i["scene"]: i["no"] for i in (s.state.get("image_pack") or {}).get("items", [])
                 if i["kind"] == "scene" and i["part"] == n}
        if missing:
            need = ", ".join(f"CLIP {items.get(m, m):02d}" for m in missing)
            tg.send(f"🦁 <b>Part {n}/{s.num_parts} — {tg.esc(part['title'])}</b>\n"
                    f"Clip Pack se {total - len(missing)}/{total} clips mil gayi. Baaki chahiye: <b>{need}</b>\n"
                    f"⏰ {CFG['schedule']['clip_deadline']} baje tak — warna part kal. Neeche har missing clip ka prompt 👇")
            clippack.send_missing(s, n, missing)
        else:
            tg.send(f"🦁 <b>Part {n}/{s.num_parts} — {tg.esc(part['title'])}</b>\nSaari clips Clip Pack se mil gayi — "
                    "edit karke preview bhej raha hoon 🎬")
        return
    for c in images.ensure_refs(cast):
        tg.send_photo(c.ref_images[0].read_bytes(),
                      f"🆕 <b>{tg.esc(c.name)}</b> ki reference image bana di (characters/{c.slug}/ref_front.png).\n"
                      f"Pasand nahi aayi? Nayi photo bhejo caption <code>/setchar {c.slug}</code> ke saath.")
    _ensure_locations(s)
    imagepack.apply_character_refs(s, cast)  # user ki bheji character images = reference
    if not ps["images"]:
        tg.send(f"🦁 <b>Part {n}/{s.num_parts} — {tg.esc(part['title'])}</b>\nAaj {total} clips hain.")
    made = []
    for sc in part["scenes"]:
        sid = str(sc["id"])
        if sid in ps["images"]:  # "" = filter ne roka, text prompt
            continue
        user_img = imagepack.scene_image(s, n, sc["id"])
        if user_img:
            cap = f"<b>CLIP {sc['id']}/{total}</b> · tumhari image"
            msg = (tg.send_photo(storage.fetch(user_img, WORK_DIR / s.id / f"p{n}s{sid}.jpg").read_bytes(), cap)
                   if storage.is_gh(user_img) else tg.send_photo_id(user_img, cap))
            ps["scene_msgs"][str(msg["message_id"])] = sc["id"]
            ps["images"][sid] = tg.largest_photo_id(msg) or user_img
        else:
            _send_scene(s, n, sc, total, ps, cast)
            made.append(sc["id"])
        s.save()  # har scene ke baad save — beech mein fail hua to agla tick yahin se shuru karega
    ps["prepared"] = True
    s.save()
    _send_part_prompt(s, n, ps, cast)
    tg.send(
        "👉 <b>Kaise karna hai:</b>\n"
        "1. Upar wala <b>ek prompt</b> Flow mein use karo — har CLIP block se alag clip banao\n"
        "2. [IMAGE] wale clip ke liye usi number ki photo (CLIP N) first frame banao\n"
        "3. Clip bot ko bhejo, <b>caption mein sirf clip number</b> (jaise 3) — order ki fikar nahi\n\n"
        + (f"ℹ️ Clip {', '.join(map(str, made))} ki image tumne nahi bheji thi, maine bana di.\n\n" if made else "")
        + f"⏰ {CFG['schedule']['clip_deadline']} baje tak saari clips nahi aayi to aaj post nahi hoga, "
        "part kal chala jayega. Aaj time nahi hai? /skip"
    )


def _send_image_pack(s: Story) -> None:
    """Story final → Image Pack + Clip Pack (poore hafte ke clips)."""
    cast = characters.load_story_cast(s.dir, s.data.get("cast"), s.data.get("side_cast"))
    try:
        if not s.state.get("image_pack"):
            imagepack.send_pack(s, cast)
        if CFG["story"].get("clip_mode", "weekly") == "weekly" and s.state.get("clip_pack") is None:
            clippack.send_pack(s, cast)
    except Exception:  # noqa: BLE001 — pack na jaye to bhi pipeline chale
        traceback.print_exc()


def _send_part_prompt(s: Story, n: int, ps: dict, cast) -> None:
    """Part ke saare clips ka ek prompt — copy-friendly <code> chunks (Telegram 4096 limit) + .txt file."""
    from .prompts import part_prompt

    part = s.part(n)
    has_image = {sc["id"]: bool(ps["images"].get(str(sc["id"]))) for sc in part["scenes"]}
    text = part_prompt(s.data["title"], part, s.num_parts, cast, _setting(s, n), has_image)
    path = WORK_DIR / s.id / f"part{n}_flow_prompt.txt"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    tg.send_document(path, f"🎥 <b>Part {n} — Flow prompt</b> (saare {len(part['scenes'])} clips, ek file)")
    chunks, cur = [], ""
    for block in text.split("\n\n"):
        if len(cur) + len(block) + 2 > 3800 and cur:
            chunks.append(cur)
            cur = ""
        cur = f"{cur}\n\n{block}" if cur else block
    if cur:
        chunks.append(cur)
    for i, ch in enumerate(chunks, 1):
        tg.send(f"🎥 <b>Flow prompt {i}/{len(chunks)}</b> (tap = copy)\n<code>{tg.esc(ch)}</code>")


def _send_scene(s: Story, n: int, sc: dict, total: int, ps: dict, cast) -> None:
    """Scene image (caption: number + dialogue), then a separate copy-paste Flow prompt as a reply to it.
    Dono messages scene se mapped hain — clip kisi ko bhi reply karke bhej sakte ho."""
    lines = "\n".join(f"• <b>{tg.esc(d['speaker'])}:</b> {tg.esc(d['line'])}" for d in sc.get("dialogue", []))
    try:
        jpeg = images.generate(sc, cast, _setting(s, n), _bg_ref(s, n, sc, ps))
    except images.ContentFlagged:
        # image nahi bani → Flow "Text to Video" wala prompt bhejo
        head = (f"<b>CLIP {sc['id']}/{total}</b> ⚠️ image nahi bani (filter) — is clip ko prompt ke "
                f"[TEXT] block se Flow ke <b>Text to Video</b> mein banao.")
        msg = tg.send(head)
        ps["scene_msgs"][str(msg["message_id"])] = sc["id"]
        ps["images"][str(sc["id"])] = ""
        return
    msg = tg.send_photo(jpeg, f"<b>CLIP {sc['id']}/{total}</b>")
    ps["scene_msgs"][str(msg["message_id"])] = sc["id"]
    ps["images"][str(sc["id"])] = tg.largest_photo_id(msg)
    _remember_location(s, sc, ps["images"][str(sc["id"])])


def _setting(s: Story, n: int) -> dict:
    return {"locations": s.data.get("locations") or {}, "time_weather": s.part(n).get("time_weather", ""),
            "props": s.data.get("props") or {}}


def _ctx(s: Story, n: int) -> dict:
    part = s.part(n)
    return {"story": s.data["title"], "part": n, "parts": s.num_parts, "part_title": part["title"],
            "scenes": len(part["scenes"]), "setting": _setting(s, n)}


def _ensure_locations(s: Story) -> None:
    """Purani stories (locations se pehle likhi) — Gemini se locations jodo, taaki background na badle."""
    if s.data.get("locations"):
        return
    try:
        story_mod.add_locations(s.data)
        s.save()
    except Exception:  # noqa: BLE001 — locations na mile to bhi images banti rahein
        traceback.print_exc()


def _bg_ref(s: Story, n: int, sc: dict, ps: dict) -> Path | None:
    """Same location ki pehli image (poori story mein) → background reference, taaki jagah har part mein same dikhe.
    Pehle isi part mein dhoondo (time/mausam bhi match), warna story-level anchor."""
    loc = sc.get("location")
    if not loc:
        return None
    for other in s.part(n)["scenes"]:
        if other["id"] == sc["id"]:
            break
        fid = ps["images"].get(str(other["id"]))
        if other.get("location") == loc and fid:
            path = WORK_DIR / s.id / f"part{n}_bg" / f"{loc}.jpg"
            return path if path.exists() else storage.fetch(fid, path)
    fid = (s.state.get("location_refs") or {}).get(loc)
    if fid:
        path = WORK_DIR / s.id / "story_bg" / f"{loc}.jpg"
        return path if path.exists() else storage.fetch(fid, path)
    return None


def _remember_location(s: Story, sc: dict, file_id: str | None) -> None:
    """Kisi location ki pehli successful image poori story ka anchor ban jaati hai."""
    loc = sc.get("location")
    if loc and file_id:
        s.state.setdefault("location_refs", {}).setdefault(loc, file_id)


def _send_prompt(sc: dict, cast, ps: dict, reply_to: int, from_image: bool, ctx: dict | None = None) -> None:
    from .prompts import flow_prompt

    text = f"🎥 <b>Scene {sc['id']} — Flow prompt</b> (tap = copy)\n<code>{tg.esc(flow_prompt(sc, cast, from_image, ctx))}</code>"
    msg = tg.send(text[:4096], reply_to=reply_to)
    ps["scene_msgs"][str(msg["message_id"])] = sc["id"]


def assemble(s: Story, n: int, part: dict, ps: dict, cast) -> Path:
    media_dir = WORK_DIR / s.id / f"part{n}_media"
    imgs, clips = {}, {}
    for sc in part["scenes"]:
        sid = str(sc["id"])
        if ps["images"].get(sid):
            imgs[sc["id"]] = storage.fetch(ps["images"][sid], media_dir / f"img_{sid}.jpg")
        else:  # filter ne image rok di thi; clip na ho to saada placeholder
            imgs[sc["id"]] = _placeholder(media_dir / f"img_{sid}.jpg")
        if sid in ps["clips"]:
            clips[sc["id"]] = storage.fetch(ps["clips"][sid], media_dir / f"clip_{sid}.mp4")
    if "music" not in ps:
        ps["music"] = pick_music(part.get("music_mood"))
    music = ASSETS_DIR / "music" / ps["music"] if ps.get("music") else None
    out = final_path(s, n)
    return video.build_reel(part, s.num_parts, cast, imgs, clips, WORK_DIR / s.id / f"part{n}_build", out,
                            music=music if music and music.exists() else None, edl=_edit_plan(s, n, part, ps, clips))


def _edit_plan(s: Story, n: int, part: dict, ps: dict, clips: dict) -> dict | None:
    """AI editor ka plan (trim, slow-mo/fast, transitions). Clips badle tabhi dobara banta hai."""
    from . import editor

    if not CFG["video"].get("smart_edit", True) or not video.voiced_clips_only(part, clips):
        return None
    if ps.get("edl") and ps.get("edl_clips") == ps["clips"]:
        return ps["edl"]
    durs = {sid: video.duration_of(path) for sid, path in clips.items()}
    try:
        edl = editor.plan(part, s.data["title"], clips, durs)
    except Exception:  # noqa: BLE001 — editor fail → simple edit, reel phir bhi banegi
        traceback.print_exc()
        edl = editor.simple(part, durs, float(CFG["video"].get("transition_seconds", 0.4)), video._transition)
    ps["edl"], ps["edl_clips"] = edl, dict(ps["clips"])
    s.save()
    return edl


def pick_music(mood: str | None) -> str | None:
    """Track from assets/music/<mood>/, else any track in assets/music/. Returns path relative to assets/music."""
    root = ASSETS_DIR / "music"
    tracks = sorted((root / (mood or "")).glob("*.mp3")) if mood else []
    tracks = tracks or sorted(root.rglob("*.mp3"))
    return str(random.choice(tracks).relative_to(root)) if tracks else None


def _placeholder(path: Path) -> Path:
    from PIL import Image
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.new("RGB", (CFG["video"]["width"], CFG["video"]["height"]), (24, 20, 16)).save(path, "JPEG")
    return path


def _thumbnail(s: Story, n: int, part: dict, ps: dict) -> Path | None:
    """Part ka cover: pehli available scene image + 'PART N/7' + hook."""
    out = WORK_DIR / s.id / f"part{n}_thumb.jpg"
    if out.exists():
        return out
    for sc in part["scenes"]:
        fid = ps["images"].get(str(sc["id"]))
        if fid:
            img = storage.fetch(fid, WORK_DIR / s.id / f"part{n}_thumbsrc.jpg")
            return video.make_thumbnail(img, part, s.num_parts, out)
    return None


def final_path(s: Story, n: int) -> Path:
    return WORK_DIR / s.id / f"part{n}.mp4"


# ───────────────────────────── publishing ─────────────────────────────

def _seconds_to_publish() -> float:
    from .config import TZ, at
    return (datetime.combine(today(), at("publish_time"), TZ) - now()).total_seconds()


def _caption(part: dict) -> str:
    return f"{part['instagram_caption']}\n\n🤖 AI-generated story"


def stage(s: Story, n: int, part: dict, ps: dict, cast) -> None:
    """Post time se pehle saara bhaari kaam: FB reel upload + Facebook ko publish_time par khud post karne ko bolo;
    IG upload + processing (retries/fallback yahin) → container ready. Post time par IG sirf media_publish (2–3 s).
    Kuch fail ho to koi baat nahi — publish() normal upload kar lega."""
    from .publish import meta

    staged = ps.setdefault("staged", {})
    final = _final_video(s, n, part, ps, cast)
    caption = _caption(part)
    publish_at = int(now().timestamp() + _seconds_to_publish())
    pub = CFG["publish"]
    if pub.get("facebook") and "facebook" not in staged and _seconds_to_publish() > 11 * 60:  # FB: ≥10 min aage
        try:
            staged["facebook"] = meta.facebook_reel(final, caption, thumbnail=_thumbnail(s, n, part, ps),
                                                    publish_at=publish_at)
            staged["facebook_at"] = publish_at
        except Exception:  # noqa: BLE001
            traceback.print_exc()
        s.save()
    if pub.get("instagram") and "ig_container" not in staged:
        tries = int(pub.get("retries_per_run", 6))
        for attempt in range(tries):
            if _seconds_to_publish() < 4 * 60:
                break  # time khatam — publish() normal tarike se karega
            try:
                staged["ig_container"] = meta.instagram_prepare(video.ig_safe(final), caption)
                staged["ig_container_at"] = time.time()
                break
            except Exception:  # noqa: BLE001
                traceback.print_exc()
                if attempt < tries - 1:
                    time.sleep(min(int(pub.get("retry_wait_seconds", 300)), max(_seconds_to_publish() - 5 * 60, 0)))
            finally:
                s.save()
    done = [k for k in ("facebook", "ig_container") if k in staged]
    tg.send(f"⏳ Part {n} post ke liye ready ({', '.join('FB' if k == 'facebook' else 'IG' for k in done) or 'kuch nahi'}) — "
            f"<b>{CFG['schedule']['publish_time']}</b> par live hoga.")


def publish(g: dict, s: Story, n: int, part: dict, ps: dict, cast) -> None:
    """Har platform par post jab tak ho na jaye: ek run mein 2 koshish, phir har run (ghante) mein dobara — koi limit nahi.
    Ek bhi platform par chala gaya to part 'published' (story aage badhe); baaki platform peeche se retry hote rahenge."""
    final = _final_video(s, n, part, ps, cast)
    _post_platforms(s, n, part, ps, final)
    pub = CFG["publish"]
    wanted = [p for p in ("facebook", "instagram", "youtube") if pub.get(p)]
    posts = ps.get("posts", {})
    if posts and not ps.get("published"):
        ps["published"] = True
        s.save()
        links = "\n".join(f"• {p}: {posts[p]}" for p in wanted if p in posts)
        pending = [p for p in wanted if p not in posts]
        tg.send(f"🚀 <b>Part {n}/{s.num_parts} post ho gaya!</b>\n{links}"
                + (f"\n⏳ {', '.join(pending)}: abhi nahi hua — har ghante try hota rahega." if pending else ""))


def _final_video(s: Story, n: int, part: dict, ps: dict, cast) -> Path:
    """Final reel: local → saved copy (GitHub storage) → warna render karke save. Retries par dobara render nahi."""
    final = final_path(s, n)
    if final.exists():
        return final
    if ps.get("final_ref"):
        try:
            return storage.fetch(ps["final_ref"], final)
        except Exception:  # noqa: BLE001 — saved copy na mile to render
            traceback.print_exc()
    final = assemble(s, n, part, ps, cast)
    try:
        ps["final_ref"] = storage.put(final, storage.release_tag(s.id), f"part{n}_final.mp4")
        s.save()
    except Exception:  # noqa: BLE001 — save fail ho to bhi post chale
        traceback.print_exc()
    return final


def _post_platforms(s: Story, n: int, part: dict, ps: dict, final: Path) -> None:
    import time

    from .publish import meta, youtube

    posts = ps.setdefault("posts", {})
    attempts = ps.setdefault("attempts", {})
    ai_note = "🤖 AI-generated story"
    nxt = (f"Part {n + 1} kal {CFG['schedule']['publish_time']} baje 🔔" if n < s.num_parts
           else "Nayi kahani kal se 🔔")
    pub = CFG["publish"]
    caption = _caption(part)
    thumb = ig_video = None
    staged = ps.get("staged") or {}

    def facebook():
        if staged.get("facebook"):
            return staged["facebook"]  # Facebook khud publish_time par post karta hai (pehle se scheduled)
        return meta.facebook_reel(final, caption, thumbnail=thumb)

    def instagram():
        nonlocal ig_video
        cid = staged.pop("ig_container", None)  # ek hi baar — fail ho to agli koshish normal upload
        if cid and time.time() - staged.get("ig_container_at", 0) < 23 * 3600:
            try:
                return meta.instagram_publish(cid, first_comment=f"{nxt} | Saare parts profile par 👆")
            except Exception:  # noqa: BLE001
                traceback.print_exc()
        ig_video = ig_video or video.ig_safe(final)
        return meta.instagram_reel(ig_video, caption, first_comment=f"{nxt} | Saare parts profile par 👆",
                                   fallback_url=meta.facebook_source(posts["facebook"]) if posts.get("facebook") else None)

    jobs = {"facebook": facebook, "instagram": instagram,  # FB pehle — IG fallback FB reel ka video URL leta hai
            "youtube": lambda: _youtube(s, part, final, youtube, nxt, ai_note)}
    for platform, job in jobs.items():
        if not pub.get(platform) or platform in posts:
            continue
        if platform == "facebook" and thumb is None and not staged.get("facebook"):
            thumb = _thumbnail(s, n, part, ps)
        tries = int(pub.get("retries_per_run", 6))
        wait = int(pub.get("retry_wait_seconds", 300))
        for attempt in range(tries):  # is run mein har ~5 min par dobara (default 6 baar = ~30 min)
            attempts[platform] = attempts.get(platform, 0) + 1
            try:
                posts[platform] = job()
                if attempts[platform] > 1:
                    tg.send(f"✅ Part {n}: <b>{platform}</b> par post ho gaya (koshish {attempts[platform]}) — {posts[platform]}")
                break
            except Exception as e:  # noqa: BLE001 — ek platform fail ho to baaki chalte rahein
                traceback.print_exc()
                k = attempts[platform]
                if attempt == 0 and k <= tries:  # pehli fail par ek baar batao
                    tg.send(f"❌ Part {n}: {platform} fail — har {wait // 60} min par dobara try kar raha hoon.\n"
                            f"<code>{tg.esc(str(e))[:800]}</code>")
                if attempt < tries - 1:
                    time.sleep(wait)
            finally:
                s.save()


def retry_pending_platforms(g: dict) -> None:
    """Published parts jinka koi platform abhi baaki hai (jaise IG fail) → har run mein dobara try."""
    pub = CFG["publish"]
    wanted = [p for p in ("facebook", "instagram", "youtube") if pub.get(p)]
    for st in all_stories(g):
        for key, ps in st.state.get("parts", {}).items():
            if not ps.get("published") or all(p in ps.get("posts", {}) for p in wanted):
                continue
            n = int(key)
            if st.start + timedelta(days=n - 1) < today() - timedelta(days=3):
                continue  # 3 din se purana — chhod do
            cast = characters.load_story_cast(st.dir, st.data.get("cast"), st.data.get("side_cast"))
            final = _final_video(st, n, st.part(n), ps, cast)
            _post_platforms(st, n, st.part(n), ps, final)


def _youtube(s: Story, part: dict, final: Path, youtube, nxt: str, ai_note: str) -> str:
    s.state["yt_playlist"] = youtube.ensure_playlist(f"{s.data['title']} | {CFG['page_name']}", s.state.get("yt_playlist"))
    s.save()
    desc = (f"{part['youtube_description']}\n\n{nxt}\n"
            f"Poori kahani: https://www.youtube.com/playlist?list={s.state['yt_playlist']}\n\n{ai_note}")
    return youtube.upload_short(final, part["youtube_title"], desc, part.get("youtube_tags", []), s.state["yt_playlist"])


# ───────────────────────────── telegram inbox ─────────────────────────────

_NAME_HINTS: dict[str, tuple[int, float]] = {}  # file_unique_id → (CLIP no, confidence), naamon se ek saath


_DUP_UIDS: dict[str, str] = {}  # file_unique_id → CLIP no jiski ye duplicate hai (batch ke andar ya pehle se)
_LOCAL: dict[str, Path] = {}  # file_unique_id → downloaded path (dobara download na karna pade)


def _prefetch_name_hints(g: dict, updates: list[dict]) -> None:
    """Bina number wali saari clips: download → frame-fingerprint se duplicates hatao → saari EK Gemini call mein
    (video + awaaz) one-to-one scenes par lagao. File ke naam par bharosa nahi (2026-10-23 wali galti)."""
    from . import dedupe

    packs = [st for st in all_stories(g) if st.state.get("clip_pack") is not None]
    if not packs:
        return
    newest = max(packs, key=lambda x: x.start)
    known = dict(newest.state["clip_pack"].get("sigs", {}))
    batch = []
    for u in updates:
        m = u.get("message") or {}
        fid = tg.video_file_id(m)
        media = m.get("video") or m.get("document") or {}
        if not fid or _caption_number(m.get("caption") or "") is not None:
            continue
        uid = media.get("file_unique_id") or fid
        try:
            path = tg.download(fid, WORK_DIR / newest.id / "incoming" / f"{m['message_id']}.mp4")
            sig = dedupe.signature(path)
        except Exception:  # noqa: BLE001
            traceback.print_exc()
            continue
        _LOCAL[uid] = path
        dup = dedupe.find_duplicate(sig, known)
        if dup:
            _DUP_UIDS[uid] = dup
            continue
        known[f"new:{uid}"] = sig
        newest.state["clip_pack"].setdefault("pending_sigs", {})[uid] = sig
        batch.append((uid, path))
    if len(batch) > 1:
        try:
            _NAME_HINTS.update(clippack.assign_batch(newest, batch))
        except Exception:  # noqa: BLE001
            traceback.print_exc()


_BULK: list[str] | None = None  # bahut saari clips ek saath → har clip ka ack nahi, aakhir mein ek summary


def process_updates(g: dict) -> None:
    global _BULK
    updates = tg.get_updates(g.get("telegram_offset", 0))
    inst = instant.instant_update_ids(updates)  # /instant wali clips Clip Pack mein nahi jaati
    story_updates = [u for u in updates if u["update_id"] not in inst]
    _prefetch_name_hints(g, story_updates)
    n_videos = sum(1 for u in story_updates if tg.video_file_id(u.get("message") or {}))
    _BULK = [] if n_videos > 3 else None
    try:
        _process(g, updates)
    finally:
        if _BULK is not None:
            _send_bulk_summary(g, _BULK)
        _BULK = None


def _send_bulk_summary(g: dict, results: list[str]) -> None:
    packs = [st for st in all_stories(g) if st.state.get("clip_pack") is not None]
    lines = [f"📦 <b>{len(results)} clips process ki</b>"]
    skipped = [r for r in results if not r.startswith("✅")]
    if skipped:
        lines += ["", *[tg.esc(r) for r in skipped[:15]]]
    if packs:
        st = max(packs, key=lambda x: x.start)
        items = [i for i in st.state["image_pack"]["items"] if i["kind"] == "scene"]
        rec = st.state["clip_pack"]["received"]
        lines.append("")
        for part in sorted({i["part"] for i in items}):
            row = [i for i in items if i["part"] == part]
            miss = [f"{i['no']:02d}" for i in row if str(i["no"]) not in rec]
            lines.append(f"Part {part}: {len(row) - len(miss)}/{len(row)}" + (f" — baaki CLIP {', '.join(miss)}" if miss else " ✅"))
    if packs:
        if all(str(i["no"]) in rec for i in items):
            lines += ["", f"✅ <b>Poora hafta ready!</b> Saari {len(items)} clips mil gayi aur part-wise save ho gayi.",
                      f"Roz subah preview aayega → Approve → {CFG['schedule']['publish_time']} par post."]
        else:
            lines += ["", "⚠️ Kuch clips missing hain — neeche har ek ka prompt aur kaunsi IMG lagani hai 👇"]
    tg.send("\n".join(lines))
    if packs:
        missing = [(i["part"], i["scene"]) for i in items if str(i["no"]) not in rec]
        if missing:  # missing clips → har ek ka prompt + reference IMG
            for part in sorted({p for p, _ in missing}):
                clippack.send_missing(st, part, [sc for p, sc in missing if p == part])


def _process(g: dict, updates: list[dict]) -> None:
    for u in updates:
        g["telegram_offset"] = u["update_id"] + 1
        if u.get("callback_query"):
            try:
                _handle_button(g, u["callback_query"])
            except Exception as e:  # noqa: BLE001
                traceback.print_exc()
                tg.send(f"⚠️ {tg.esc(str(e))[:1000]}")
            continue
        msg = u.get("message")
        if not msg or str(msg["chat"]["id"]) != str(tg.chat_id()):
            continue  # sirf tumhari chat ki baat sunega
        try:
            if not instant.handle_message(msg) and not shorts.handle_message(msg):
                _handle_message(g, msg)
        except Exception as e:  # noqa: BLE001
            traceback.print_exc()
            tg.send(f"⚠️ {tg.esc(str(e))[:1000]}", reply_to=msg["message_id"])


def _handle_button(g: dict, cq: dict) -> None:
    if str(((cq.get("message") or {}).get("chat") or {}).get("id")) != str(tg.chat_id()):
        return
    if instant.handle_button(cq) or shorts.handle_button(cq):
        return
    data = cq.get("data", "")
    if data.startswith("idea:"):
        req = g.get("idea_request")
        if not req or req.get("answer"):
            tg.answer_callback(cq["id"], "Idea pehle hi chuna ja chuka hai")
            return
        choice = data.split(":")[1]
        if choice == "own":
            tg.answer_callback(cq["id"], "✍️ Likh ke bhejo")
            tg.send("✍️ <b>Apna idea likh ke bhejo</b> — jitna detail doge utna achha (kahani, characters, setting, "
                    "ending). Jaise: <i>Ek gareeb chaiwala aur ek ameer ladki, Mumbai local train, happy ending</i>")
            return
        if choice == "more":
            tg.answer_callback(cq["id"], "🔄 Naye ideas aa rahe hain")
            g.pop("idea_request", None)
            _ask_for_idea(g, latest_story(g))
            return
        reply = _choose_idea(g, int(choice), None)
        tg.answer_callback(cq["id"], "✅ Chun liya")
        tg.send(reply + "\nAgle run mein story likh ke approval ke liye bhejta hoon.")
    elif data == "story:ok":
        p = _pending_story(g)
        if p:
            p.state["approved"] = True
            p.save()
            _send_image_pack(p)
        tg.answer_callback(cq["id"], "✅ Approved")
        tg.send(f"✅ Story approved: <b>{tg.esc(p.data['title'])}</b>" if p else "Koi story pending nahi.")
    elif data == "post:approve":
        target = _open_part(g)
        if target:
            s, n = target
            s.part_state(n)["approved_post"] = True
            if s.start + timedelta(days=n - 1) < today():  # late part → turant post, story na khiske
                s.part_state(n)["post_now"] = True
            s.save()
        when = CFG["schedule"]["publish_time"]
        tg.answer_callback(cq["id"], f"✅ {when} par post hoga")
        tg.send(f"✅ Approved — Part {target[1]} {when} baje post hoga (us waqt ke baad approve kiya to agle run mein)."
                if target else "Koi part approval ke liye ready nahi.")
    elif data == "post:now":
        target = _open_part(g)
        if target:
            s, n = target
            s.part_state(n)["post_now"] = True
            s.save()
        tg.answer_callback(cq["id"], "🚀 Post ho jayega")
        tg.send("🚀 Agle run mein post ho jayega." if target else "Koi part post ke liye ready nahi.")


def _handle_message(g: dict, msg: dict) -> None:
    text = (msg.get("text") or msg.get("caption") or "").strip()
    cmd, _, arg = text.partition(" ")
    cmd = cmd.split("@")[0].lower()
    arg = arg.strip()

    vid = tg.video_file_id(msg)
    if vid:
        return _receive_clip(g, msg, vid, text)
    if cmd == "/setchar":
        return _set_character(msg, arg)
    photo = tg.largest_photo_id(msg) or (
        (msg.get("document") or {}).get("file_id") if ((msg.get("document") or {}).get("mime_type") or "").startswith("image/") else None)
    if photo:
        return _receive_pack_image(g, msg, photo, text)
    reply_id = str((msg.get("reply_to_message") or {}).get("message_id", ""))
    fix_num = _caption_number(text) if text and not text.startswith("/") else None
    if reply_id and fix_num is not None:  # bot ke "✅ IMG …" jawab ko reply karke sahi number
        for st in all_stories(g):
            cfid = (st.state.get("clip_msgs") or {}).get(reply_id)
            if cfid:
                rec = st.state["clip_pack"]["received"]
                for k, v in list(rec.items()):
                    if v == cfid:
                        del rec[k]
                label = clippack.receive(st, fix_num, cfid)
                return tg.send(f"🔁 Theek kiya: CLIP {fix_num:02d} — {tg.esc(label)}" if label
                               else f"CLIP {fix_num} is pack mein nahi hai.", reply_to=msg["message_id"])
            fid = (st.state.get("pack_msgs") or {}).get(reply_id)
            if fid:
                label = imagepack.reassign(st, fid, fix_num)
                return tg.send(f"🔁 Theek kiya: IMG {fix_num:02d} — {tg.esc(label)}" if label
                               else f"IMG {fix_num} is pack mein nahi hai.", reply_to=msg["message_id"])
    req = g.get("idea_request")
    if req and not req.get("answer") and text and not text.startswith("/"):
        n = int(text) if text.isdigit() else None
        return tg.send(_choose_idea(g, n, None if n else text) + "\nAgle run mein likh ke approval ke liye bhejta hoon.",
                       reply_to=msg["message_id"])

    s_today = story_for(g, today())
    if cmd in ("/start", "/help"):
        tg.send(HELP + (shorts.HELP if shorts.enabled() else "") + f"\n\nTumhara chat id: <code>{msg['chat']['id']}</code>")
    elif cmd == "/status":
        tg.send(_status(g))
    elif cmd == "/ok":
        p = _pending_story(g)
        if p:
            p.state["approved"] = True
            p.save()
            tg.send(f"✅ Approved: <b>{tg.esc(p.data['title'])}</b>")
            _send_image_pack(p)
        else:
            tg.send("Abhi koi story approval ke liye pending nahi hai.")
    elif cmd == "/redo":
        p = _pending_story(g)
        if p:
            g["pending_redo"] = {"story_id": p.id, "feedback": arg or "Aur zyada emotional aur dramatic banao"}
            tg.send("🔄 Theek hai, abhi dobara likhta hoon.")
        else:
            tg.send("Story shuru ho chuki hai, ab redo nahi ho sakta. Agli story ke liye /theme use karo.")
    elif cmd == "/theme":
        g["theme"] = arg or None
        tg.send(f"🎭 Agli story ka theme: <b>{tg.esc(arg) or 'Gemini ki marzi'}</b>")
    elif cmd == "/cast":
        slugs = [x.lower() for x in arg.split()]
        valid = [x for x in slugs if x in characters.all_slugs()]
        g["cast"] = valid or None
        tg.send(f"🎬 Agli story ka cast: <b>{', '.join(valid) or 'sab characters'}</b>\n"
                f"Available: {', '.join(characters.all_slugs())}")
    elif cmd == "/redoscene" and s_today:
        _redo_scene(s_today, arg)
    elif cmd == "/skip" and s_today:
        ps = s_today.part_state(s_today.part_number_on(today()))
        ps["skip"] = True
        s_today.save()
        tg.send("⏭ Theek hai, aaj post nahi hoga. Part kal jayega (agle run mein schedule khisak jayega).")
    elif cmd == "/qaok":
        target = _open_part(g)
        if target:
            st, n = target
            ps = st.part_state(n)
            ps.update({"qa_override": True, "assembled": False})
            st.save()
            tg.send(f"👍 Part {n}: quality check skip — agle run mein preview bhejunga.")
    elif cmd == "/missing":
        target = _open_part(g)
        if not target:
            return tg.send("Abhi koi part clips ka wait nahi kar raha.")
        st, n = target
        ps = st.part_state(n)
        miss = [sc["id"] for sc in st.part(n)["scenes"] if str(sc["id"]) not in ps["clips"]]
        if miss:
            clippack.send_missing(st, n, miss)
        else:
            tg.send("Is part ki saari clips aa chuki hain ✅")
    elif cmd == "/clippack":
        st = latest_story(g)
        if st:
            clippack.send_pack(st, characters.load_story_cast(st.dir, st.data.get("cast"), st.data.get("side_cast")))
    elif cmd == "/prompts":
        target = _open_part(g)
        if not target:
            return tg.send("Abhi koi part clips ka wait nahi kar raha.")
        s, n = target
        ps = s.part_state(n)
        _send_part_prompt(s, n, ps, characters.load_story_cast(s.dir, s.data.get("cast"), s.data.get("side_cast")))
    elif cmd == "/postnow" and s_today:
        ps = s_today.part_state(s_today.part_number_on(today()))
        ps["post_now"] = True
        s_today.save()
        tg.send("🚀 Agle run mein post ho jayega (har ghante chalta hai).")
    elif cmd.startswith("/"):
        tg.send(HELP)


def _open_part(g: dict) -> tuple[Story, int] | None:
    """Sabse pehla part jiske scenes bhej diye gaye par post nahi hua (postpone ke baad kal wala bhi)."""
    best = None
    for st in all_stories(g):
        for key, ps in st.state["parts"].items():
            if ps.get("prepared") and not ps.get("published"):
                d = st.start + timedelta(days=int(key) - 1)
                if best is None or d < best[0]:
                    best = (d, st, int(key))
    return (best[1], best[2]) if best else None


def _caption_number(text: str) -> int | None:
    import re

    m = re.search(r"\d+", text or "")
    return int(m.group()) if m else None


def _clip_no_from_name(name: str) -> int | None:
    import re

    stem = name.rsplit(".", 1)[0].lower().strip()
    m = re.search(r"(?:clip|img)[\s_\-]*0*(\d{1,3})(?!\d)", stem) or re.fullmatch(r"0*(\d{1,3})", stem)
    return int(m.group(1)) if m else None


def _receive_pack_image(g: dict, msg: dict, file_id: str, text: str) -> None:
    stories = [st for st in all_stories(g) if st.state.get("image_pack")]
    if not stories:
        return tg.send("Abhi koi Image Pack khula nahi hai.", reply_to=msg["message_id"])
    # number: caption → reply (bot ke galat andaze ko sudharna) → file ka naam → AI pehchaan
    num = _caption_number(text)
    if num is None:
        num = _clip_no_from_name((msg.get("document") or {}).get("file_name", ""))
    guessed = False
    if num is None:
        newest = max(stories, key=lambda x: x.start)
        path = tg.download(file_id, WORK_DIR / newest.id / "incoming" / f"{msg['message_id']}.jpg")
        num, conf = imagepack.identify(newest, path)
        if num is None or conf < 0.45:
            return tg.send("🤔 Ye image pehchaan nahi paya — is message ko reply karke <b>IMG number</b> likh do.",
                           reply_to=msg["message_id"])
        guessed = True
    for st in sorted(stories, key=lambda x: x.start, reverse=True):  # sabse nayi story ka pack pehle
        label = imagepack.receive(st, num, file_id)
        if label:
            got, total = imagepack.progress(st)
            note = "\n<i>(maine dekh ke pehchana — galat ho to is message ko reply karke sahi number likho)</i>" if guessed else ""
            m = tg.send(f"✅ IMG {num:02d} — {tg.esc(label)} ({got}/{total}){note}", reply_to=msg["message_id"])
            st.state.setdefault("pack_msgs", {})[str(m["message_id"])] = file_id  # reply se number sudharne ke liye
            st.save()
            return
    tg.send(f"IMG {num} kisi Image Pack mein nahi hai.", reply_to=msg["message_id"])


def _receive_clip(g: dict, msg: dict, file_id: str, text: str) -> None:
    packs = [st for st in all_stories(g) if st.state.get("clip_pack") is not None]
    if packs:
        return _receive_pack_clip(g, msg, file_id, text, packs)
    target = _open_part(g)
    if not target:
        return tg.send("Abhi koi part clips ka wait nahi kar raha.", reply_to=msg["message_id"])
    s, n = target
    ps = s.part_state(n)
    scene_ids = [sc["id"] for sc in s.part(n)["scenes"]]

    num = _caption_number(text)
    reply = (msg.get("reply_to_message") or {}).get("message_id")
    if num in scene_ids:  # caption number sabse pehle — order upar-neeche ho to bhi sahi
        sid = num
    elif reply and str(reply) in ps["scene_msgs"]:
        sid = ps["scene_msgs"][str(reply)]
    else:
        return tg.send(f"Clip ke caption mein <b>clip number</b> likho (1–{len(scene_ids)}), phir dobara bhejo.",
                       reply_to=msg["message_id"])

    ps["clips"][str(sid)] = file_id
    ps["assembled"] = False  # nayi clip aayi → reel dobara banegi
    s.save()
    got = sum(1 for i in scene_ids if str(i) in ps["clips"])
    done = " Sab aa gayi! Agle run mein reel ban jayegi 🎬" if got == len(scene_ids) else ""
    tg.send(f"✅ CLIP {sid} mil gayi ({got}/{len(scene_ids)}).{done}", reply_to=msg["message_id"])


def _receive_pack_clip(g: dict, msg: dict, file_id: str, text: str, packs: list[Story]) -> None:
    """Weekly mode: clip ka CLIP number (= scene ki IMG number) — caption → file ka naam → Gemini pehchaan."""
    media = msg.get("video") or msg.get("document") or msg.get("animation") or {}
    uid = media.get("file_unique_id")
    for st in packs:  # same video dobara aayi → skip
        known = (st.state.get("clip_pack") or {}).get("uids", {})
        if uid and uid in known:
            return _ack(msg, f"⏭ Ye video pehle aa chuki hai (CLIP {known[uid]:02d}) — skip.")
    if uid in _DUP_UIDS:  # frame-fingerprint se pakdi (compress/rename hui copy bhi)
        dup = _DUP_UIDS[uid]
        return _ack(msg, "⏭ Duplicate video — " + (f"CLIP {int(dup):02d} pehle se hai" if str(dup).isdigit()
                                                   else "isi batch mein dobara aayi") + ", skip.")
    num = _caption_number(text)
    if num is None:  # sirf "clip 05" / "05" jaisa naam — Flow ke naam mein date-time ke number hote hain
        num = _clip_no_from_name((msg.get("video") or msg.get("document") or {}).get("file_name", ""))
    newest = max(packs, key=lambda x: x.start)
    guessed = False
    hint = _NAME_HINTS.get(uid)
    if num is None and hint and hint[1] >= 0.5 and str(hint[0]) not in newest.state["clip_pack"]["received"]:
        num, guessed = hint[0], True  # batch mein saari clips dekh ke pehchana
    if num is None:
        path = _LOCAL.get(uid) or tg.download(file_id, WORK_DIR / newest.id / "incoming" / f"{msg['message_id']}.mp4")
        num, conf = clippack.identify(newest, path)
        if num is None or conf < 0.45:
            return _ack(msg, "🤔 Ek clip pehchaan nahi paya — us video ko reply karke CLIP number likh do.", force=True)
        guessed = True
    for st in sorted(packs, key=lambda x: x.start, reverse=True):
        label = clippack.receive(st, num, file_id)
        if not label:
            continue
        if uid:
            st.state["clip_pack"].setdefault("uids", {})[uid] = num
        sig = st.state["clip_pack"].get("pending_sigs", {}).pop(uid, None)
        if sig is None and _LOCAL.get(uid):
            from . import dedupe
            sig = dedupe.signature(_LOCAL[uid])
        if sig:
            st.state["clip_pack"].setdefault("sigs", {})[str(num)] = sig
        part_no = int(label.split()[1])
        ps = st.state["parts"].get(str(part_no))
        if ps and ps.get("prepared") and not ps.get("published"):  # aaj/khula part → reel dobara banegi
            ps["clips"].update(clippack.clips_for_part(st, part_no))
            ps["assembled"] = False
            ps.pop("qa_override", None)
        got, total = clippack.progress(st)
        note = "\n<i>(maine dekh ke pehchana — galat ho to is message ko reply karke sahi CLIP number likho)</i>" if guessed else ""
        m = _ack(msg, f"✅ CLIP {num:02d} — {tg.esc(label)} ({got}/{total}){note}")
        st.state.setdefault("clip_msgs", {})[str(m["message_id"] if m else msg["message_id"])] = file_id
        st.save()
        return
    _ack(msg, f"CLIP {num} kisi Clip Pack mein nahi hai.")


def _ack(msg: dict, text: str, force: bool = False) -> dict | None:
    """Bulk mode mein ack summary mein jaata hai; warna turant reply."""
    if _BULK is not None and not force:
        _BULK.append(text.split("\n")[0])
        return None
    return tg.send(text, reply_to=msg["message_id"])


def _redo_scene(s: Story, arg: str) -> None:
    n = s.part_number_on(today())
    ps = s.part_state(n)
    part = s.part(n)
    if not arg.isdigit() or not any(sc["id"] == int(arg) for sc in part["scenes"]):
        return tg.send("Scene number do, jaise: /redoscene 3")
    sc = next(sc for sc in part["scenes"] if sc["id"] == int(arg))
    ps["clips"].pop(str(sc["id"]), None)
    ps["assembled"] = False
    _send_scene(s, n, sc, len(part["scenes"]), ps, characters.load_story_cast(s.dir, s.data.get("cast"), s.data.get("side_cast")))
    s.save()


def _set_character(msg: dict, arg: str) -> None:
    photo = tg.largest_photo_id(msg)
    doc = msg.get("document") or {}
    if not photo and (doc.get("mime_type") or "").startswith("image/"):
        photo = doc["file_id"]
    name, _, look = arg.partition(" ")
    slug = story_mod.slugify(name)
    if not photo or not name:
        return tg.send("Photo bhejo aur caption mein likho: <code>/setchar shera</code>\n"
                       "Naya character: <code>/setchar lomdi Fox with red fur in a black suit…</code>")
    folder = CHARACTERS_DIR / slug
    folder.mkdir(parents=True, exist_ok=True)
    for old in folder.glob("ref_front.*"):
        old.unlink()
    tg.download(photo, folder / "ref_front.jpg")
    yml = folder / "character.yaml"
    if not yml.exists():
        yml.write_text(yaml.safe_dump({
            "name": name.capitalize(), "species": "", "look": look or f"{name} (look update karo)",
            "personality": "", "voice": "hi-IN-MadhurNeural", "pitch": "+0Hz",
        }, allow_unicode=True, sort_keys=False), encoding="utf-8")
        extra = "\n⚠️ Naya character bana hai — characters/{}/character.yaml mein look/voice zaroor bharna.".format(slug)
    elif look:
        data = yaml.safe_load(yml.read_text(encoding="utf-8"))
        data["look"] = look
        yml.write_text(yaml.safe_dump(data, allow_unicode=True, sort_keys=False), encoding="utf-8")
        extra = "\nLook bhi update ho gaya."
    else:
        extra = ""
    tg.send(f"🖼 <b>{slug}</b> ki reference image update ho gayi (repo mein commit ho jayegi).{extra}",
            reply_to=msg["message_id"])


def _status(g: dict) -> str:
    out = [f"🕐 {now().strftime('%d %b %H:%M')}"]
    s = story_for(g, today())
    if s:
        n = s.part_number_on(today())
        ps = s.part_state(n)
        total = len(s.part(n)["scenes"])
        out.append(f"📖 {tg.esc(s.data['title'])} — Part {n}/{s.num_parts}")
        out.append(f"Scenes bheje: {len(ps['images'])}/{total} | Clips aayi: {len(ps['clips'])}/{total}")
        out.append(f"Reel bani: {'✅' if ps.get('assembled') else '—'} | Post: "
                   + (", ".join(ps.get('posts', {})) or '—'))
    else:
        out.append("Aaj koi part nahi.")
    p = _pending_story(g)
    if p and (not s or p.id != s.id):
        out.append(f"\nAgli: {tg.esc(p.data['title'])} ({p.start.strftime('%d %b')}) "
                   f"{'✅ approved' if p.state['approved'] else '⏳ approval pending — /ok'}")
    out.append(f"Next theme: {g.get('theme') or 'auto'} | Next cast: {', '.join(g.get('cast') or []) or 'sab'}")
    return "\n".join(out)
