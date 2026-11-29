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
CAMERAS = ["static", "push_in", "pull_out", "orbit", "pan_left", "pan_right", "low_angle", "high_angle", "shake", "close_up", "wide"]
SLOTS = ["left", "right", "center", "back", "hero", "sky", "table"]
MOODS = ["day", "night", "space", "studio", "alarm"]
HATS = ["none", "cap", "helmet", "hardhat", "chef", "crown", "headset", "police", "cowboy", "grad"]
HAIRS = ["none", "short", "spiky", "bun", "long", "bald"]
EXTRAS = ["none", "tie", "glasses", "labcoat", "badge", "mustache", "beard", "scarf"]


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

STYLE:
- Hook in the first sentence (a surprising question or fact). Simple words, short punchy sentences, a bit of humour,
  tension → payoff. End with a twist/insight and a short follow call ("Follow for tomorrow's news.").
- Skip boilerplate trivia (funding disclosures, "X is a sponsor of Y", author bios) — only story facts.
- Characters are simple cartoon people (big round white head, stick limbs). Give each a role (e.g. "NASA engineer",
  "the new guy", "news anchor", "CEO"), a fixed look and short name tag. Never draw or name a real private person;
  public figures may be described by their role only (e.g. "the CEO", "the President") — no likeness.
- {n_min}–{n_max} scenes. Each scene's narration is 1–2 sentences (8–22 words). The narration is the ONLY audio.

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
- `camera` ∈ {cameras}; `mood` ∈ {moods} (optional lighting override; "alarm" = flashing red for drama).
- `accent`: optional hex colour for highlights.

CAST LOOK FIELDS: body (hex colour), hair ∈ {hairs}, hairColor (hex), hat ∈ {hats}, extra ∈ {extras},
extra2 ∈ {extras}, tag (≤ 10 chars name tag, e.g. "NEW GUY", "CEO").

Return ONLY JSON:
{{"title": "≤ 70 chars, curiosity title for YouTube Shorts, no clickbait lies",
  "description": "2–3 sentences + 'Sources:' line with outlet names + 4–6 hashtags incl. #shorts #news",
  "tags": ["8–12 YouTube tags"],
  "topic": "short topic key, e.g. 'nasa artemis delay'",
  "cast": {{"key": {{"body": "#hex", "hair": "...", "hairColor": "#hex", "hat": "...", "extra": "...", "extra2": "...", "tag": "..."}}}},
  "scenes": [{{"narration": "...", "set": "name or null", "props": [{{"name": "...", "slot": "...", "text": "..."}}],
               "characters": [{{"who": "key", "expression": "...", "action": "..."}}],
               "screen_text": "...", "stat": "...", "camera": "...", "mood": "...", "accent": "#hex"}}],
  "new_objects": [{{"name": "snake_case", "kind": "set|prop|hero", "description": "visual description", "fallback": "existing name"}}]
}}"""


def _has_facts(t: str) -> None:
    if not t or "FACTS" not in t.upper():
        raise ValueError("no facts")


def research(done_topics: list[str], topic: str | None = None) -> str:
    """Google Search grounding first; its free quota is small → fallback: free RSS feeds + the article's own text."""
    task = (f"Research this topic the owner asked for and find its LATEST verified news angle: {topic}" if topic
            else "Find the single most interesting, trending US news story right now for a general audience.")
    prompt = RESEARCH_PROMPT.format(today=date.today().strftime("%d %B %Y"), task=task,
                                    done="; ".join(done_topics[-30:]) or "nothing yet")
    try:
        r = gemini.generate(prompt, types.GenerateContentConfig(
            tools=[types.Tool(google_search=types.GoogleSearch())], temperature=0.7), validate=_has_facts, quota="search:")
        return r.text.strip()
    except Exception as e:  # noqa: BLE001
        print(f"research: Google Search unavailable ({str(e)[:120]}) → RSS", flush=True)
    return research_rss(done_topics, topic)


FEEDS = [
    "https://feeds.npr.org/1001/rss.xml",            # NPR news
    "https://feeds.npr.org/1007/rss.xml",            # NPR science
    "https://feeds.npr.org/1019/rss.xml",            # NPR technology
    "https://feeds.bbci.co.uk/news/world/us_and_canada/rss.xml",
    "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml",
    "https://feeds.bbci.co.uk/news/technology/rss.xml",
    "https://techcrunch.com/feed/",
    "https://www.nasa.gov/news-release/feed/",
]
UA = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36"}


def fetch_feeds(max_age_hours: int = 72) -> list[dict]:
    import email.utils
    import time as _t
    import xml.etree.ElementTree as ET

    import requests

    items = []
    for url in FEEDS:
        try:
            root = ET.fromstring(requests.get(url, headers=UA, timeout=20).content)
        except Exception as e:  # noqa: BLE001
            print(f"rss: {url} fail {e}", flush=True)
            continue
        for it in root.iter("item"):
            title = (it.findtext("title") or "").strip()
            link = (it.findtext("link") or "").strip()
            desc = re_sub_tags(it.findtext("description") or "")[:400]
            pub = it.findtext("pubDate")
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


def research_rss(done_topics: list[str], topic: str | None = None) -> str:
    items = fetch_feeds()
    if not items:
        raise RuntimeError("News research fail: Google Search quota khatam aur RSS feeds bhi nahi mile")
    items = sorted(items, key=lambda i: i["age_h"])[:60]
    listing = "\n".join(f"[{k}] ({i['source']}, {i['age_h']}h ago) {i['title']} — {i['desc'][:200]}" for k, i in enumerate(items))
    today_s = date.today().strftime("%d %B %Y")
    r = gemini.generate(PICK_PROMPT.format(today=today_s, done="; ".join(done_topics[-30:]) or "nothing yet", items=listing,
                                           topic=f"The owner wants this topic if any story matches it: {topic}" if topic else ""),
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
    for key, lk in (script.get("cast") or {}).items():
        lk = lk if isinstance(lk, dict) else {}
        cast[str(key)] = {"body": str(lk.get("body") or "#ffd23f"), "hair": pick(lk.get("hair"), HAIRS, "none"),
                          "hairColor": str(lk.get("hairColor") or "#8a5a3b"), "hat": pick(lk.get("hat"), HATS, "none"),
                          "extra": pick(lk.get("extra"), EXTRAS, "none"), "extra2": pick(lk.get("extra2"), EXTRAS, "none"),
                          "tag": str(lk.get("tag") or "")[:10].upper()}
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
        seconds=seconds, words=int(seconds * 2.75), research=research_text, catalog=library.catalog_text(lib),
        n_min=max(8, seconds // 8), n_max=max(10, seconds // 5), slots=SLOTS, expressions=EXPRESSIONS,
        actions=ACTIONS, cameras=CAMERAS, moods=MOODS, hairs=HAIRS, hats=HATS, extras=EXTRAS)
    if feedback:
        prompt += f"\n\nOWNER FEEDBACK on the previous version (apply it): {feedback}"

    def ok(text: str) -> None:
        d = json.loads(text[text.find("{"): text.rfind("}") + 1])
        if len(d.get("scenes") or []) < 5:
            raise ValueError("too few scenes")

    r = gemini.generate(prompt, types.GenerateContentConfig(response_mime_type="application/json", temperature=0.9), validate=ok)
    raw = r.text
    script = _clean(json.loads(raw[raw.find("{"): raw.rfind("}") + 1]), lib)
    script["research"] = research_text
    return script


def word_count(script: dict) -> int:
    return sum(len(s["narration"].split()) for s in script["scenes"])
