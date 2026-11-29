"""Gemini: (1) research one fresh US news story with Google Search, (2) turn it into a scene-by-scene story script
that only uses objects from the 3D library (or declares the new ones it needs)."""
from __future__ import annotations

import json
from datetime import date

from google.genai import types

from .. import gemini
from ..config import CFG
from . import library

ACTIONS = ["idle", "talk", "point", "wave", "walk", "run", "jump", "panic", "think", "celebrate", "shrug", "sit"]
EXPRESSIONS = ["neutral", "happy", "sad", "shocked", "angry", "worried", "smug", "excited"]
CAMERAS = ["static", "push_in", "pull_out", "orbit", "pan_left", "pan_right", "low_angle", "high_angle", "shake", "close_up", "wide",
           "medium", "extreme_close_up", "over_shoulder", "corridor", "street_low", "follow", "dolly_left", "dolly_right"]
SLOTS = ["left", "right", "center", "back", "hero", "sky", "table"]
MOODS = ["day", "night", "space", "studio", "alarm"]
HATS = ["none", "cap", "helmet", "hardhat", "chef", "crown", "headset", "police", "cowboy", "grad", "firefighter", "pilot",
        "nurse", "beanie", "straw", "ranger", "sailor", "military", "hood"]
HAIRS = ["none", "short", "spiky", "bun", "long", "bald", "curly", "ponytail"]
EXTRAS = ["none", "tie", "glasses", "sunglasses", "labcoat", "badge", "mustache", "beard", "scarf", "stethoscope",
          "backpack", "medal", "bowtie", "goggles"]
OUTFITS = ["none", "suit", "labcoat", "robe", "scrubs", "overalls", "hiviz", "apron", "uniform", "hoodie", "camo", "dress",
           "spacesuit"]
HOLDS = ["none", "clipboard", "mic", "briefcase", "gavel", "phone", "book", "wrench", "sign", "coffee", "pointer", "ballot",
         "cane", "flag", "laptop"]


def presets() -> dict:
    d = json.loads((library.V3D / "characters.json").read_text(encoding="utf-8"))
    return {k: v for k, v in d.items() if not k.startswith("_")}


def cfg() -> dict:
    return CFG.get("shorts") or {}


RESEARCH_PROMPT = """Today is {today}. You are the researcher for a US YouTube Shorts channel that explains
the latest news as short, funny animated stories with real facts.

{task}

Rules:
- Use Google Search. The story must be REAL and from the last 3 days (prefer last 24 hours), widely reported.
- Good topics: space, science, tech/AI, money & economy, weird/viral news, health discoveries, animals, records,
  big business moves, world events explained simply. AVOID: deaths/tragedies as the main topic, graphic crime,
  partisan election claims, anything you cannot verify from 2+ reputable outlets.
- Already covered recently (do NOT repeat): {done}

Return plain text in this exact layout:
HEADLINE: ...
DATE: ...
WHY IT'S INTERESTING: one line
FACTS:
1. concrete fact with numbers/names/places
2. ...
(8–12 facts, only verified ones)
SOURCES:
- Outlet — URL
- ...
"""

SCRIPT_PROMPT = """Write a {seconds}-second YouTube Short script (≈{words} spoken words, US English) that tells
this news as a fun STORY with characters — like a mini cartoon — while every claim stays true to the research.

RESEARCH:
{research}

{style_guide}

- Skip boilerplate trivia (funding disclosures, "X is a sponsor of Y", author bios) — only story facts.
- Characters are simple cartoon people (big round white head, stick limbs). Never draw or name a real private
  person; public figures only by role ("the CEO", "the President") — no likeness.
- {n_min}–{n_max} SHOTS (each shot = one "scene" object). Each shot's narration is 4–11 words (one clause / short
  sentence); consecutive shots read as one flowing voiceover. The narration is the ONLY audio.

3D OBJECT LIBRARY (use these names exactly — prefer them!):
{catalog}

SCENE RULES:
- `set`: one SET name from the library, or null (then the scene is an empty background — use for space/sky shots
  with a hero object). Vary sets; don't use the same set more than 4 scenes in a row.
- `props`: 0–2 items. Each {{name, slot, text}}; slot ∈ {slots}. Use slot "hero" for big HERO objects
  (rocket, airplane, house, satellite) — then use at most 1 character or none.
- If the story truly needs an object that is NOT in the library (e.g. "hospital", "volcano", "court"),
  you MAY use a new snake_case name — but then list it in `new_objects` with kind, a visual description
  and `fallback` = the closest existing library name (used if the new one isn't ready). Max 2 new objects.
- `characters`: 0–3 items {{who, expression, action}} (who = key from `cast`).
  expression ∈ {expressions}; action ∈ {actions}.
- `screen_text`: ≤ 3 words for screens/signs in the set (e.g. "GO", "OFF COURSE", "$2.1B").
- `stat`: optional big fact card for numbers (≤ 4 words, e.g. "408 KM UP", "+12% IN A DAY"). Use in ~1/3 of scenes.
- `camera` ∈ {cameras}; `focus` = index of the character the camera frames (for medium / close_up /
  extreme_close_up / over_shoulder / follow); `mood` ∈ {moods} ("night" = dark moody, "alarm" = flashing red).
  CAMERA GRAMMAR: the BACKGROUND tells the story — at least 70% of shots must show the whole set (static / wide /
  corridor / street_low / dolly_left / dolly_right / push_in / follow). Per location: establish wide → maybe ONE
  medium or over_shoulder → back to wide. close_up / extreme_close_up only for a big reaction (max 3 per video).
  Use action "walk" + camera "follow" to move "you" between places. Never repeat the same camera twice in a row.
- `accent`: optional hex colour for highlights.

CAST: pick a PRESET for every character (ready-made role looks):
{presets}
Optional overrides per cast member: body (hex shirt colour, to tell two same-role people apart), tag (≤ 10 chars name
tag, e.g. "NEW GUY", "CEO"), holdText (text on a held sign/ballot). Only if no preset fits, give a custom look with
outfit ∈ {outfits}, hat ∈ {hats}, hair ∈ {hairs}, extra ∈ {extras}, hold ∈ {holds}.

Return ONLY JSON:
{{"title": "≤ 70 chars, curiosity title for YouTube Shorts, no clickbait lies",
  "description": "2–3 sentences + 'Sources:' line with outlet names + 4–6 hashtags incl. #shorts #news",
  "tags": ["8–12 YouTube tags"],
  "topic": "short topic key, e.g. 'nasa artemis delay'",
  "cast": {{"key": {{"preset": "doctor", "tag": "DR. LEE", "body": "#hex (optional)"}}}},
  "scenes": [{{"narration": "...", "set": "name or null", "props": [{{"name": "...", "slot": "...", "text": "..."}}],
               "characters": [{{"who": "key", "expression": "...", "action": "..."}}], "focus": 0,
               "screen_text": "...", "stat": "...", "camera": "...", "mood": "...", "accent": "#hex"}}],
  "new_objects": [{{"name": "snake_case", "kind": "set|prop|hero", "description": "visual description", "fallback": "existing name"}}]
}}"""


def _has_facts(t: str) -> None:
    if not t or "FACTS" not in t.upper():
        raise ValueError("no facts")


STYLE_GUIDE = """STYLE (learned from the reference shorts we copy the FEEL of — not their content):
- HOOK = a paradox in the first sentence: "X is illegal, yet there's one on every street." / "This costs $0, yet
  everyone pays for it." The viewer must think "wait, how?" in 3 seconds.
- POV = SECOND PERSON. The viewer is the hero: "You walk in…", "you try to cash it in…", "you follow him…".
  Cast key "you" (preset new_guy or everyday_person, give a bright body colour) appears in most shots. Other
  characters (clerk, cop, CEO, scientist…) react to "you".
- STRUCTURE = a JOURNEY through 3–6 locations that explains HOW something really works, step by step:
  setup (the situation) → you try something → obstacle/surprise → you follow a clue → REVEAL of the hidden mechanism
  (~70% in) → punchline shot (a sign/screen/stat that sums it up, e.g. a board reading "GAMBLING: NONE ✓")
  → optional 1-line follow call.
- Each location gets 3–6 consecutive shots (same `set`), then move on (show "you" walking: action walk + camera
  follow, or a street_low establishing shot of the next place).
- PACE = fast: ~3.2 words per second, shots 1.5–3 seconds, no filler. Concrete visual details (what's on the sign,
  what's in the bucket) — every sentence must be drawable with the library.
- Tone: curious, dry humour, smug reveal. Short sentences. Facts exactly as in the research."""


def research(done_topics: list[str], topic: str | None = None, category: str | None = None) -> str:
    """Google Search grounding first; its free quota is small → fallback: free RSS feeds + the article's own text."""
    cat = CATEGORY_DESC.get(category or "", "")
    task = (f"Research this topic the owner asked for and find its LATEST verified news angle: {topic}" if topic
            else f"Today's category is {cat.upper()}. Find the single most interesting, trending US story in this category."
            if cat else "Find the single most interesting, trending US news story right now for a general audience.")
    prompt = RESEARCH_PROMPT.format(today=date.today().strftime("%d %B %Y"), task=task,
                                    done="; ".join(done_topics[-30:]) or "nothing yet")
    try:
        r = gemini.generate(prompt, types.GenerateContentConfig(
            tools=[types.Tool(google_search=types.GoogleSearch())], temperature=0.7), validate=_has_facts, quota="search:")
        return r.text.strip()
    except Exception as e:  # noqa: BLE001
        print(f"research: Google Search unavailable ({str(e)[:120]}) → RSS", flush=True)
    return research_rss(done_topics, topic, category)


# category → RSS feeds (2026-11-29 checked). "_general" = always mixed in as backup.
CATEGORY_FEEDS = {
    "tech": ["https://feeds.npr.org/1019/rss.xml", "https://feeds.bbci.co.uk/news/technology/rss.xml",
             "https://techcrunch.com/feed/", "https://www.theverge.com/rss/index.xml"],
    "sports": ["https://feeds.bbci.co.uk/sport/rss.xml", "https://www.cbssports.com/rss/headlines/"],
    "entertainment": ["https://variety.com/feed/", "https://www.hollywoodreporter.com/feed/",
                      "https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml", "https://feeds.npr.org/1008/rss.xml"],
    "money": ["https://feeds.bbci.co.uk/news/business/rss.xml", "https://feeds.npr.org/1006/rss.xml"],
    "science": ["https://feeds.npr.org/1007/rss.xml", "https://www.space.com/feeds/all",
                "https://www.sciencedaily.com/rss/top/science.xml", "https://www.nasa.gov/news-release/feed/",
                "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml"],
    "weird": ["https://feeds.npr.org/1001/rss.xml", "https://feeds.bbci.co.uk/news/world/us_and_canada/rss.xml",
              "https://www.sciencedaily.com/rss/top/science.xml"],
    "health": ["https://feeds.npr.org/1128/rss.xml", "https://feeds.bbci.co.uk/news/health/rss.xml",
               "https://feeds.npr.org/1004/rss.xml"],
    "_general": ["https://feeds.npr.org/1001/rss.xml", "https://feeds.bbci.co.uk/news/world/us_and_canada/rss.xml"],
}
CATEGORY_DESC = {
    "tech": "technology, AI, gadgets, apps, internet, big tech companies",
    "sports": "sports — NFL, NBA, MLB, soccer, Olympics, records, transfers, big games (fun angle, no injuries focus)",
    "entertainment": "movies, TV, streaming, music, celebrities' projects, box office, awards (no gossip about private lives)",
    "money": "money, business, economy, prices, jobs, companies, markets explained simply",
    "science": "science and space — discoveries, NASA/space launches, nature, climate science",
    "weird": "weird, surprising or viral news — strange-but-true stories, odd laws, unusual records",
    "health": "health, food, medicine, world events explained simply",
}
FEEDS = sorted({u for v in CATEGORY_FEEDS.values() for u in v})
UA = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36"}


def fetch_feeds(max_age_hours: int = 72, feeds: list[str] | None = None) -> list[dict]:
    import email.utils
    import time as _t
    import xml.etree.ElementTree as ET

    import requests

    items = []
    atom = "{http://www.w3.org/2005/Atom}"
    for url in feeds or FEEDS:
        try:
            root = ET.fromstring(requests.get(url, headers=UA, timeout=20).content)
        except Exception as e:  # noqa: BLE001
            print(f"rss: {url} fail {e}", flush=True)
            continue
        entries = list(root.iter("item")) or list(root.iter(f"{atom}entry"))  # RSS ya Atom (The Verge)
        for it in entries:
            title = (it.findtext("title") or it.findtext(f"{atom}title") or "").strip()
            link_el = it.find(f"{atom}link")
            link = (it.findtext("link") or (link_el.get("href") if link_el is not None else "") or "").strip()
            desc = re_sub_tags(it.findtext("description") or it.findtext(f"{atom}summary") or "")[:400]
            pub = it.findtext("pubDate")
            if not pub and it.findtext(f"{atom}updated"):
                import datetime as _dt
                try:
                    pub = email.utils.format_datetime(_dt.datetime.fromisoformat(it.findtext(f"{atom}updated").replace("Z", "+00:00")))
                except ValueError:
                    pub = None
            try:
                age_h = (_t.time() - email.utils.parsedate_to_datetime(pub).timestamp()) / 3600 if pub else 0
            except Exception:  # noqa: BLE001
                age_h = 0
            if title and link and age_h <= max_age_hours:
                items.append({"title": title, "link": link, "desc": desc, "age_h": round(age_h, 1),
                              "source": url.split("/")[2].replace("feeds.", "").replace("www.", "")})
    return items


def re_sub_tags(html_text: str) -> str:
    import html as _h
    import re
    return _h.unescape(re.sub(r"<[^>]+>", " ", html_text)).replace("\xa0", " ").strip()


def fetch_article(url: str) -> str:
    import re

    import requests

    page = requests.get(url, headers=UA, timeout=30).text
    page = re.sub(r"(?is)<(script|style|noscript|svg|header|footer|nav|aside)[^>]*>.*?</\1>", " ", page)
    paras = [re.sub(r"\s+", " ", re_sub_tags(p)) for p in re.findall(r"(?is)<p[^>]*>(.*?)</p>", page)]
    text = "\n".join(p for p in paras if len(p) > 60)
    return text[:9000]


PICK_PROMPT = """Today is {today}. Pick the ONE story below that would make the most interesting, fun animated
explainer YouTube Short for a general US audience (surprising, visual, easy to explain; science/space/tech/money/
weird/world events). AVOID deaths/tragedies as the main topic, graphic crime, partisan politics.
Already covered (don't repeat): {done}
{topic}
Return ONLY JSON: {{"pick": <index>, "why": "one line"}}

{items}"""

FACTS_PROMPT = """From the article text below (source: {source}, {link}) write the research notes for a news short.
Use ONLY facts stated in the text — no outside knowledge, no guesses.

HEADLINE: ...
DATE: {today}
WHY IT'S INTERESTING: one line
FACTS:
1. ...
(6–12 facts with the concrete numbers/names/places from the text)
SOURCES:
- {source} — {link}

ARTICLE TEXT:
{text}"""


def research_rss(done_topics: list[str], topic: str | None = None, category: str | None = None) -> str:
    import re

    feeds = CATEGORY_FEEDS.get(category or "", []) + CATEGORY_FEEDS["_general"] if category in CATEGORY_FEEDS else None
    items = fetch_feeds(feeds=feeds)
    if category in CATEGORY_FEEDS:  # pehle category ki feeds ki khabrein, general sirf backup
        cat_hosts = {u.split("/")[2] for u in CATEGORY_FEEDS[category]}
        items.sort(key=lambda i: (0 if any(h.replace("www.", "").replace("feeds.", "") in i["source"] for h in cat_hosts) else 1))
    if not items:
        raise RuntimeError("News research fail: Google Search quota khatam aur RSS feeds bhi nahi mile")
    # pehle ho chuki khabrein code mein hi hatao (Gemini "done" list ignore kar deta tha — 2026-11-29 California 2 baar)
    stop = {"the", "a", "an", "of", "and", "in", "on", "for", "to", "is", "why", "how", "but", "with", "its", "after"}
    keys = lambda txt: {w[:5] for w in re.findall(r"[a-z0-9$]+", txt.lower()) if len(w) > 2 and w not in stop}  # noqa: E731  (5-letter stem)
    done_keys = [keys(d) for d in done_topics[-60:]]
    items = [i for i in items if not any(len(keys(i["title"]) & dk) >= 2 for dk in done_keys)]
    items = items[:80] if category else sorted(items, key=lambda i: i["age_h"])[:60]
    listing = "\n".join(f"[{k}] ({i['source']}, {i['age_h']}h ago) {i['title']} — {i['desc'][:200]}" for k, i in enumerate(items))
    today_s = date.today().strftime("%d %B %Y")
    r = gemini.generate(PICK_PROMPT.format(today=today_s, done="; ".join(done_topics[-30:]) or "nothing yet", items=listing,
                                           topic=(f"The owner wants this topic if any story matches it: {topic}" if topic else
                                                  f"Today's category: {CATEGORY_DESC[category]} — pick a story from this category." if category in CATEGORY_DESC else "")),
                        types.GenerateContentConfig(response_mime_type="application/json", temperature=0.6),
                        validate=lambda t: json.loads(t[t.find("{"): t.rfind("}") + 1])["pick"])
    order = [int(json.loads(r.text[r.text.find("{"): r.text.rfind("}") + 1])["pick"])]
    order += [k for k in range(len(items)) if k not in order]
    for k in order[:5]:  # article text na mile (paywall/JS) → agla
        it = items[k % len(items)]
        try:
            text = fetch_article(it["link"])
        except Exception as e:  # noqa: BLE001
            print(f"rss: article fail {it['link']}: {e}", flush=True)
            continue
        if len(text) < 800:
            continue
        r = gemini.generate(FACTS_PROMPT.format(source=it["source"], link=it["link"], today=today_s, text=text),
                            types.GenerateContentConfig(temperature=0.3), validate=_has_facts)
        return r.text.strip()
    raise RuntimeError("News research fail: koi article padha nahi ja saka")


def _clean(script: dict, lib: dict) -> dict:
    """Clamp enums, resolve object names, collect missing objects."""
    pick = lambda v, opts, d: v if v in opts else d  # noqa: E731
    new_objects = {}
    for o in script.get("new_objects") or []:
        n = library.slug(str(o.get("name", "")))
        if n and n not in lib:
            new_objects[n] = {"name": n, "kind": pick(o.get("kind"), library.KINDS, "prop"),
                              "description": str(o.get("description", ""))[:300],
                              "fallback": library.resolve(o.get("fallback"), lib)}

    def obj(name, kind_hint):
        if not name or str(name).lower() in ("null", "none"):
            return None
        r = library.resolve(str(name), lib)
        if r:
            return r
        n = library.slug(str(name))
        if n not in new_objects:
            new_objects[n] = {"name": n, "kind": kind_hint, "description": str(name), "fallback": None}
        return n

    cast = {}
    pres = presets()
    for key, lk in (script.get("cast") or {}).items():
        lk = lk if isinstance(lk, dict) else {}
        p = library.slug(str(lk.get("preset") or ""))
        base = dict(pres.get(p) or pres.get(p.rstrip("s")) or {})
        if not base:  # custom look
            base = {"body": "#ffd23f", "hair": pick(lk.get("hair"), HAIRS, "none"), "hairColor": str(lk.get("hairColor") or "#8a5a3b"),
                    "hat": pick(lk.get("hat"), HATS, "none"), "outfit": pick(lk.get("outfit"), OUTFITS, "none"),
                    "extra": pick(lk.get("extra"), EXTRAS, "none"), "extra2": pick(lk.get("extra2"), EXTRAS, "none"),
                    "hold": pick(lk.get("hold"), HOLDS, "none")}
        if isinstance(lk.get("body"), str) and lk["body"].startswith("#"):
            base["body"] = lk["body"]
        if lk.get("tag"):
            base["tag"] = str(lk["tag"])[:10].upper()
        if lk.get("holdText"):
            base["holdText"] = str(lk["holdText"])[:12]
        base["preset"] = p if p in pres else "custom"
        cast[str(key)] = base
    scenes = []
    for i, sc in enumerate(script.get("scenes") or [], 1):
        narration = str(sc.get("narration") or "").strip()
        if not narration:
            continue
        props = []
        for p in (sc.get("props") or [])[:2]:
            name = obj((p or {}).get("name"), "prop")
            if name:
                props.append({"name": name, "slot": pick(p.get("slot"), SLOTS, None), "text": str(p.get("text") or "")[:24]})
        chars = []
        for c in (sc.get("characters") or [])[:3]:
            who = str((c or {}).get("who", ""))
            if who not in cast:
                if not cast:
                    continue
                who = next(iter(cast))
            chars.append({"who": who, "expression": pick(c.get("expression"), EXPRESSIONS, "neutral"),
                          "action": pick(c.get("action"), ACTIONS, "idle")})
        scenes.append({"id": i, "narration": narration, "set": obj(sc.get("set"), "set"), "props": props,
                       "characters": chars, "screen_text": str(sc.get("screen_text") or "")[:24],
                       "stat": str(sc.get("stat") or "")[:28], "camera": pick(sc.get("camera"), CAMERAS, "static"),
                       "focus": int(sc["focus"]) if str(sc.get("focus", "")).isdigit() else 0,
                       "mood": pick(sc.get("mood"), MOODS, None), "accent": sc.get("accent") or None})
    for o in new_objects.values():  # fallback zaroor ho
        if not o["fallback"]:
            o["fallback"] = {"set": "news_studio", "hero": "globe"}.get(o["kind"])
    return {"title": str(script.get("title") or "")[:100], "description": str(script.get("description") or ""),
            "tags": [str(t) for t in (script.get("tags") or [])][:15], "topic": str(script.get("topic") or ""),
            "cast": cast, "scenes": scenes, "new_objects": list(new_objects.values())}


def write_script(research_text: str, feedback: str = "") -> dict:
    c = cfg()
    seconds = int(c.get("target_seconds", 110))
    lib = library.load()
    prompt = SCRIPT_PROMPT.format(
        seconds=seconds, words=int(seconds * 3.1), research=research_text, catalog=library.catalog_text(lib),
        n_min=max(10, int(seconds / 3.2)), n_max=max(14, int(seconds / 2.2)), slots=SLOTS, expressions=EXPRESSIONS,
        style_guide=STYLE_GUIDE,
        actions=ACTIONS, cameras=CAMERAS, moods=MOODS, hairs=HAIRS, hats=HATS, extras=EXTRAS,
        presets=", ".join(presets()), outfits=OUTFITS, holds=HOLDS)
    if feedback:
        prompt += f"\n\nOWNER FEEDBACK on the previous version (apply it): {feedback}"

    min_words = int(seconds * 3.1 * 0.7)
    min_shots = max(10, int(seconds / 3.2))
    prompt += (f"\n\nLENGTH IS MANDATORY: at least {min_words} narration words in total and at least {min_shots} shots. "
               f"Count them before answering — a shorter script is rejected.")

    best: dict = {"words": 0, "text": ""}

    def ok(text: str) -> None:
        d = json.loads(text[text.find("{"): text.rfind("}") + 1])
        sc = d.get("scenes") or []
        words = sum(len(str(x.get("narration", "")).split()) for x in sc)
        if words > best["words"] and len(sc) >= 5:
            best.update(words=words, text=text)
        if len(sc) < min_shots * 0.85 or words < min_words:  # chhota script → dobara (2026-11-29: 163 words / 15 shots aaya tha)
            print(f"script too short ({words} words, {len(sc)} shots) → retry", flush=True)
            raise ValueError("too short")

    try:
        raw = gemini.generate(prompt, types.GenerateContentConfig(response_mime_type="application/json", temperature=0.9),
                              validate=ok).text
    except RuntimeError:
        if not best["text"]:
            raise
        # saari koshishein chhoti → sabse lamba wala (fail se behtar; 2026-11-29 GitHub run 250/225 words par ruk gaya)
        print(f"script: using longest attempt ({best['words']} words)", flush=True)
        raw = best["text"]
    script = _clean(json.loads(raw[raw.find("{"): raw.rfind("}") + 1]), lib)
    script["research"] = research_text
    return script


def word_count(script: dict) -> int:
    return sum(len(s["narration"].split()) for s in script["scenes"])
