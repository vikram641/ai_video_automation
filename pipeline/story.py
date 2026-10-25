"""Story writer: one Gemini call → a full 7-part serialized story as JSON."""
from __future__ import annotations

import json
import re

from google import genai
from google.genai import types

from .characters import Character
from .config import CFG, secret

PROMPT = """You are the head writer of a viral Indian Instagram Reels / YouTube Shorts page
"{page}". The page posts hyper-realistic AI stories where animals with human bodies
(anthropomorphic lions, tigers, bears, foxes...) live ordinary Indian lives alongside humans.
Stories are emotional, relatable and dramatic: respect vs. insult, rich vs. poor,
friendship, sacrifice, karma, a twist that makes people comment and share.

Write ONE serialized story in exactly {parts} parts. One part is posted per day.
Each part is a {min_seconds}–{max_seconds} second vertical reel with exactly {scenes} scenes (never shorter).

CAST (main characters):
{cast}

SIDE CHARACTERS: you may add recurring side characters (humans or animals) the story needs — define each in
"side_characters" with a unique name, kind ("human" or the animal species), gender, role and a ~30-word fixed
visual look (face/body, hair or fur, outfit, accessories). Use exactly these names in scene "characters" lists
and as dialogue speakers. Unnamed extras (crowd, passers-by) stay unnamed and only in the background.

THEME: {theme}

STORY MUST BE EASY TO UNDERSTAND (viewers scroll fast; many see only one part)
- One simple main conflict for the whole story, and ONE clear event per part (what happens, why it matters).
- In each part's first 2 scenes the viewer learns who these people are to each other and where we are (through
  dialogue or the Narrator recap) — never assume they saw the previous part.
- Characters say each other's names (or relation: "Maa", "Bhaiya", "Sir") early, so viewers know who is who.
- Show the cause before the effect: every twist and every surprise is set up in an earlier scene or part.
- No unexplained jumps in time or place; if time passes, a Narrator line bridges it ("Agle din…").
- Max 3–4 speaking characters per part. Simple everyday Hindi words, no confusing riddles.
- The last scene of each part makes the stakes obvious (what will happen next?) — that is the cliffhanger.
{feedback}
CONSISTENT LOCATIONS (very important — images are generated one by one and must look like one film)
- Define 2–5 recurring "locations" for the whole story. For each, write a ~40-word fixed visual description
  with concrete anchors (layout, colors, signboards, key objects, architecture) — e.g. "Shera's garage: narrow
  roadside workshop, rusty tin roof, red rolling shutter, hand-painted yellow 'SHERA MOTORS' board, tyres
  stacked on the left, single bulb inside, cracked concrete road in front".
- Every scene names exactly one "location" key. Keep each part to 1–2 locations.
- Each part has one "time_weather" (e.g. "rainy evening, light rain, wet road, warm streetlights") that all its
  scenes share, unless the story clearly moves to another time.
- image_prompt must NOT re-describe the location or weather (added automatically) — only who, action,
  expression, camera angle.
- LANGUAGE OF DESCRIPTIONS: every visual field — location descriptions, time_weather, side character "look",
  image_prompt, video_prompt, emotion, prop descriptions — must be in ENGLISH (image/video models need English). Only dialogue
  lines are Hindi (Devanagari), and captions/titles/hooks are Hinglish.

RECURRING PROPS (a vehicle or object that appears in 2+ scenes — bike, car, auto-rickshaw, puja thali, phone,
letter, bag, gift box…)
- Define each once in "props" with a unique key and a ~25-word fixed look (model, color, details) — e.g. "bike":
  "black Royal Enfield Classic 350, chrome tank badge, round headlight, brown leather seat, small dent on the left
  fuel tank". Every scene lists in "props" the keys visible in it. Never change a prop's look between scenes.

SCENE RULES (each scene becomes ONE 8-second video clip made in Google Veo from ONE still image)
- One scene = one continuous 8-second shot in one place. No time jumps inside a scene.
- Dialogue per scene: at most 2 lines and about 15 words in total, so it can be spoken calmly inside 8 seconds
  (Hindi ≈ 2.5 words/second, with a small pause between lines). Narrator lines are short voiceovers (max ~12 words).
- TIMING inside the 8 seconds: ~1 s of action/reaction before the first word, a short natural pause between two
  lines, last word done by ~7 s, then a held reaction (smile, shock, tear) — so cuts never chop a word.
- Every line has a "delivery": a short English acting direction for the voice and face — emotion, volume, pace
  (e.g. "softly, shy smile, slow", "angry, loud, fast", "teasing, playful"). Make it fit the moment.
- About half the scenes may have no dialogue at all — pure action, reaction or atmosphere — so the episode can
  breathe; but the story must still be clear from the dialogue that is there.
- Every line is a COMPLETE sentence that starts and ends inside its own scene. Never split one sentence or one
  question-and-answer across two scenes; if a conversation is long, give each exchange its own scene.
- Each line is written exactly as it must be spoken — no "..." trailing off, no stage directions inside the line.
- "characters" lists EVERY character visible in the shot, including every speaker (except Narrator).
- image_prompt = the exact frozen moment when the dialogue starts: shot type first (wide/medium/close),
  who stands where, who faces whom, hands and props, facial emotion. It must match the dialogue and the
  previous scene (no contradictions).
- Physical logic in every frame: characters stand/sit on the floor inside the place (on a rooftop: inside the
  railing, never beyond it); chairs and cinema seats face the screen/table, side by side; riders sit on the
  vehicle facing forward; nobody floats or stands inside a wall.
- Camera angle with purpose: when a character looks AT something (moon, a gift, a letter, through a chalni or
  window), use an over-the-shoulder or from-behind shot so the viewer sees what they see.
- Frame the characters, not distractions: no TV/cinema screen, poster or crowd behind them unless the story
  needs it (in a cinema hall, shoot them from the front/side in the dim seats, screen not visible).
- video_prompt = what physically happens during those 8 seconds, starting from that image: body movement,
  acting of the speakers, one simple camera move. Never introduce new characters or change location.
  A ritual or multi-step action is written as ordered steps ("first …, then …, finally …"), max 3 steps.
- "emotion" = one or two words for the main feeling of the scene (e.g. "shy hope", "anger").
- Continuity across scenes and parts: wet clothes, injuries, props, money, vehicles carry over; the same
  location must look the same; a character can't be in two places at once.
- Parts 2 to 7: the first scene starts with a short Narrator recap of the previous part (max ~10 words).

RULES
- Part 1 must hook in the first 2 seconds. EVERY part except the last ends on a cliffhanger.
- The last part gives a satisfying emotional payoff.
- Dialogue in natural spoken {language} written in Devanagari script, short lines (max ~10 words), easy to say
  aloud — no tongue-twisters, no long English phrases.
  Dialogue style: {dialogue_style}
  Speaker is a cast member's name or "Narrator". 0–2 lines per scene, total part speech ≤ 35 seconds.
- image_prompt: English, a single still frame for a photo-realistic image generator: who is
  where, doing what, expression, camera angle, lighting. Do NOT describe a character's
  clothes/looks (they are added automatically) — just name them. Images must pass a strict
  family-friendly safety filter: show romance only through gestures (sharing an umbrella, a shy
  smile, holding hands, an arm around the shoulder, a kiss on the forehead at most — never a lip kiss),
  never words like intimate, sensual, passionate, "romantic tension";
  prefer medium/wide shots over close-ups between a couple; no blood, weapons or injuries on screen.
- video_prompt: English, 1–3 sentences for the image-to-video model (Google Veo): the motion only,
  plus camera move. 8 seconds.
- Captions must be written for Indian audience, Hinglish allowed.
- instagram_caption: hook line + "Part N/{parts}" + CTA for next part; max 5 hashtags at the
  end, always include {series_tag}.
- youtube_title: ≤ 90 chars, include "Part N" and "#shorts".
- youtube_tags: 8–12 plain keywords (no #).

Return ONLY JSON in this shape:
{{
  "title": "story title (Hinglish)",
  "logline": "one line summary",
  "locations": {{"garage": "fixed ~40-word visual description", "...": "..."}},
  "side_characters": [{{"name": "Sharma", "kind": "human", "gender": "male", "role": "greedy builder",
                       "look": "~30-word fixed visual description"}}],
  "props": [{{"key": "bike", "description": "~25-word fixed look"}}],
  "parts": [
    {{
      "part": 1,
      "title": "part title",
      "hook": "first-line hook text shown on screen (Hinglish, ≤ 8 words)",
      "music_mood": "one of: emotional, tense, happy, action",
      "time_weather": "rainy evening, light rain, wet road, warm streetlights",
      "scenes": [
        {{
          "id": 1,
          "characters": ["Shera"],
          "location": "garage",
          "props": ["bike"],
          "emotion": "shy hope",
          "image_prompt": "...",
          "video_prompt": "...",
          "dialogue": [{{"speaker": "Shera", "line": "...", "delivery": "softly, shy smile, slow"}}]
        }}
      ],
      "instagram_caption": "...",
      "youtube_title": "...",
      "youtube_description": "...",
      "youtube_tags": ["..."]
    }}
  ]
}}"""


def _cast_block(cast: list[Character]) -> str:
    return "\n".join(f"- {c.name} ({c.species}): personality — {c.personality}" for c in cast)


def write_story(cast: list[Character], theme: str | None, feedback: str | None = None) -> dict:
    client = genai.Client(api_key=secret("GEMINI_API_KEY"))
    prompt = PROMPT.format(
        page=CFG["page_name"],
        parts=CFG["story"]["parts"],
        scenes=CFG["story"]["scenes_per_part"],
        min_seconds=CFG["story"].get("min_seconds", 60),
        max_seconds=CFG["story"].get("min_seconds", 60) + 15,
        cast=_cast_block(cast),
        theme=theme or CFG["story"].get("default_theme") or "your choice — pick something fresh and relatable",
        feedback=(f"\nEDITOR FEEDBACK ON THE PREVIOUS DRAFT (apply it — this overrides the cast rules above): {feedback}\n"
                  "If the feedback asks to add, remove or replace characters, do it: drop those cast members completely "
                  "and create the new characters in \"side_characters\" (with full looks) so they can take their roles.\n")
                 if feedback else "",
        language=CFG["story"]["language"],
        dialogue_style=" ".join(CFG["story"].get("dialogue_style", "natural").split()),
        series_tag=CFG["series_hashtag"],
    )
    data = json.loads(_generate_json(client, prompt, 1.0, _story_schema()))
    if isinstance(data.get("locations"), list):  # schema list → purana dict format
        data["locations"] = {loc["key"]: loc["description"] for loc in data["locations"] if loc.get("key")}
    if isinstance(data.get("props"), list):
        data["props"] = {pr["key"]: pr["description"] for pr in data["props"] if pr.get("key")}
    _validate(data)
    return data


IDEAS_PROMPT = """You pitch story ideas for the viral Indian AI-reels page "{page}": anthropomorphic animals with
human bodies living ordinary Indian lives; emotional/dramatic 7-part serialized stories in Hindi.
Cast available: {cast}
Already done recently (do NOT repeat): {done}
Today is {today}.

First use Google Search to research what is trending RIGHT NOW (this week) for Indian audiences on Instagram Reels
and YouTube Shorts: viral story formats and emotional themes, upcoming festivals/events in the next 2 weeks,
big news/social topics people are talking about, trending meme formats or songs moods (only as inspiration).

Then pitch {n} fresh, very different 7-part story ideas that ride those trends but stay wholesome and relatable.
Each idea: Hinglish, max 2 short lines (setting + conflict + twist hint), plus one short line on which trend it uses,
plus the characters it needs: reuse existing cast members where they fit, and suggest at most 2 NEW characters
(anthropomorphic animal, Indian name) only if the story really needs them — with species, gender, role and a
~25-word English visual look (body, fur, outfit, accessories) for the image generator.

Return ONLY JSON (no markdown):
{{"ideas": [{{"idea": "...", "trend": "why it fits a current trend",
  "characters": [{{"name": "Shera", "new": false, "role": "hero"}},
                 {{"name": "Bholu", "new": true, "species": "elephant", "gender": "male", "role": "funny landlord",
                   "look": "..."}}]}}]}}"""


def suggest_ideas(cast: list[Character], done_titles: list[str], n: int = 5) -> list[dict]:
    """[{"idea": ..., "trend": ...}] — Google Search grounded; falls back to a plain call if search fails."""
    import datetime

    client = genai.Client(api_key=secret("GEMINI_API_KEY"))
    prompt = IDEAS_PROMPT.format(page=CFG["page_name"], cast=_cast_block(cast), n=n,
                                 done="; ".join(done_titles) or "nothing yet",
                                 today=datetime.date.today().strftime("%d %B %Y"))
    import time

    attempts = [  # (model, use Google Search) — search ki free limit / model busy ho to agla try
        (CFG["models"]["text"], True), (CFG["models"]["text"], False),
        (CFG["models"].get("text_fallback", "gemini-flash-lite-latest"), False),
    ]
    text, last = "", None
    for k, (model, search) in enumerate(attempts):
        try:
            cfg = (types.GenerateContentConfig(tools=[types.Tool(google_search=types.GoogleSearch())], temperature=1.0)
                   if search else types.GenerateContentConfig(response_mime_type="application/json", temperature=1.1))
            text = client.models.generate_content(model=model, contents=prompt, config=cfg).text
            break
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(5 * (k + 1))
    if not text:
        raise RuntimeError(f"ideas nahi bane: {last}")
    raw = text[text.find("{"): text.rfind("}") + 1]
    ideas = json.loads(raw)["ideas"]
    out = []
    for i in ideas[:n]:
        if isinstance(i, str):
            out.append({"idea": i, "trend": "", "characters": []})
        else:
            out.append({"idea": str(i.get("idea", "")), "trend": str(i.get("trend", "")),
                        "characters": [c for c in (i.get("characters") or []) if isinstance(c, dict) and c.get("name")]})
    return out


LOCATIONS_PROMPT = """This is a 7-part AI-video story. Its scene images are generated one at a time, and the
backgrounds keep changing between scenes. Add consistent locations.

Return ONLY JSON:
{{"locations": {{"key": "fixed ~40-word visual description with concrete anchors (layout, colors, signboards, objects)"}},
  "parts": [{{"part": 1, "time_weather": "e.g. rainy evening, light rain, wet road, warm streetlights",
             "scene_locations": {{"1": "key", "2": "key"}}}}]}}
Use 2–5 locations total and 1–2 per part. Story:
{story}"""


def add_locations(data: dict) -> dict:
    """Older stories (written before locations existed): ask Gemini to add them. Mutates + returns data."""
    slim = {"title": data.get("title"), "parts": [
        {"part": p["part"], "title": p.get("title"),
         "scenes": [{"id": s["id"], "image_prompt": s.get("image_prompt", "")} for s in p["scenes"]]}
        for p in data["parts"]]}
    client = genai.Client(api_key=secret("GEMINI_API_KEY"))
    resp = client.models.generate_content(
        model=CFG["models"]["text"],
        contents=LOCATIONS_PROMPT.format(story=json.dumps(slim, ensure_ascii=False)),
        config=types.GenerateContentConfig(response_mime_type="application/json", temperature=0.4),
    )
    extra = json.loads(resp.text)
    data["locations"] = extra.get("locations", {})
    by_part = {int(p["part"]): p for p in extra.get("parts", [])}
    for p in data["parts"]:
        info = by_part.get(p["part"], {})
        p.setdefault("time_weather", info.get("time_weather", ""))
        for s in p["scenes"]:
            s.setdefault("location", info.get("scene_locations", {}).get(str(s["id"]), ""))
    return data


def _story_schema():
    """Gemini structured output — model sirf valid JSON de sakta hai (lite model bhi)."""
    from pydantic import BaseModel

    class Line(BaseModel):
        speaker: str
        line: str
        delivery: str

    class Scene(BaseModel):
        id: int
        characters: list[str]
        location: str
        props: list[str]
        emotion: str
        image_prompt: str
        video_prompt: str
        dialogue: list[Line]

    class Part(BaseModel):
        part: int
        title: str
        hook: str
        music_mood: str
        time_weather: str
        scenes: list[Scene]
        instagram_caption: str
        youtube_title: str
        youtube_description: str
        youtube_tags: list[str]

    class Location(BaseModel):
        key: str
        description: str

    class Prop(BaseModel):
        key: str
        description: str

    class Side(BaseModel):
        name: str
        kind: str
        gender: str
        role: str
        look: str

    class StoryOut(BaseModel):
        title: str
        logline: str
        locations: list[Location]
        side_characters: list[Side]
        props: list[Prop]
        parts: list[Part]

    return StoryOut


def _clean_json(text: str) -> str:
    """```json fences, aage-peeche ka text aur trailing commas hatao."""
    import re

    text = (text or "").strip()
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text)
    start, end = text.find("{"), text.rfind("}")
    if start != -1 and end != -1:
        text = text[start:end + 1]
    return re.sub(r",(\s*[}\]])", r"\1", text)


def _generate_json(client, prompt: str, temperature: float, schema=None) -> str:
    """Gemini busy (503) / rate limit (429) par ruk ke retry, phir doosre Flash versions, aakhir mein lite."""
    import time

    models = [CFG["models"]["text"], CFG["models"]["text"], *CFG["models"].get("text_backups", []),
              CFG["models"].get("text_fallback", "gemini-flash-lite-latest")]
    last = None
    for k, model in enumerate(models):
        try:
            cfg = types.GenerateContentConfig(response_mime_type="application/json", temperature=temperature,
                                              **({"response_schema": schema} if schema else {}))
            resp = client.models.generate_content(model=model, contents=prompt, config=cfg)
            text = _clean_json(resp.text)
            json.loads(text)  # galat JSON → agla attempt
            return text
        except json.JSONDecodeError as e:
            last = e
            time.sleep(3)
        except Exception as e:  # noqa: BLE001
            last = e
            if not any(code in str(e) for code in ("503", "429", "500", "UNAVAILABLE", "RESOURCE_EXHAUSTED")):
                raise
            time.sleep(15 * (k + 1))
    raise RuntimeError(f"Gemini abhi available nahi: {last}")


def _validate(data: dict) -> None:
    parts = data.get("parts") or []
    if len(parts) != CFG["story"]["parts"]:
        raise ValueError(f"Story mein {len(parts)} parts aaye, {CFG['story']['parts']} chahiye the")
    for i, p in enumerate(parts, 1):
        p["part"] = i
        if not p.get("scenes"):
            raise ValueError(f"Part {i} mein scenes nahi hain")
        for j, s in enumerate(p["scenes"], 1):
            s["id"] = j
            s.setdefault("dialogue", [])
            s.setdefault("characters", [])
            s["props"] = [k for k in s.get("props") or [] if k in (data.get("props") or {})]
            for d in s["dialogue"]:  # jo bol raha hai wo screen par hona chahiye
                sp = d.get("speaker", "")
                if sp and sp != "Narrator" and sp not in s["characters"]:
                    s["characters"].append(sp)


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:40] or "story"


def summary_text(data: dict) -> str:
    lines = [f"📖 <b>{data['title']}</b>", f"<i>{data.get('logline', '')}</i>", ""]
    for p in data["parts"]:
        lines.append(f"<b>Part {p['part']}:</b> {p['title']} — {p.get('hook', '')}")
    return "\n".join(lines)
