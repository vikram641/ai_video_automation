"""3D object library for the shorts module.

video3d/src/objects/<name>/<design>.tsx          approved objects (in git = version history + free storage)
video3d/src/objects_pending/<name>/<design>.tsx  code the user sent from Claude, waiting for check + /ok
video3d/library.json                             catalog: kind, description, designs, aliases (Gemini sees this)
video3d/src/objects/registry.ts                  AUTO-GENERATED import table (render uses only approved objects)
"""
from __future__ import annotations

import io
import json
import re
import shutil
import zipfile
from pathlib import Path

from ..config import ROOT

V3D = ROOT / "video3d"
OBJ_DIR = V3D / "src" / "objects"
PENDING_DIR = V3D / "src" / "objects_pending"
LIBRARY = V3D / "library.json"

NAME_RE = re.compile(r"^[a-z][a-z0-9_]{1,39}$")
KINDS = ("set", "prop", "hero")
MAX_FILE_BYTES = 40_000

# Built-in aliases so Gemini's wording still finds an object
DEFAULT_ALIASES = {
    "auditorium": ["annual_meeting", "shareholder_meeting", "conference_hall", "keynote", "lecture_hall", "theater", "convention"],
    "fast_food_counter": ["fast_food", "restaurant", "diner", "mcdonalds", "drive_thru", "burger_joint", "food_court"],
    "burger": ["hamburger", "cheeseburger", "big_mac"],
    "soda_cup": ["cola", "soda", "coke", "cherry_cola", "soft_drink", "drink_cup"],
    "news_studio": ["studio", "newsroom", "tv_studio", "news_desk", "broadcast"],
    "city_street": ["city", "street", "downtown", "road", "town"],
    "space": ["outer_space", "orbit", "earth_orbit", "cosmos"],
    "mission_control": ["control_room", "nasa_control", "launch_control"],
    "office": ["workplace", "corporate_office", "boardroom", "company"],
    "lab": ["laboratory", "science_lab", "research_lab"],
    "living_room": ["home", "house_interior", "apartment", "room"],
    "rocket": ["spaceship", "launch", "spacecraft", "starship"],
    "phone": ["smartphone", "mobile", "iphone", "cellphone", "app"],
    "money": ["cash", "dollars", "coins", "bills"],
    "car": ["vehicle", "auto", "taxi", "electric_car", "tesla"],
    "globe": ["world", "earth_globe", "map"],
    "chart": ["graph", "stock_chart", "stocks", "bar_chart", "stock_market"],
    "podium": ["lectern", "press_conference", "speech"],
    "satellite": ["space_station", "iss", "probe"],
    "house": ["home_exterior", "real_estate", "suburb"],
    "robot": ["ai", "android", "chatbot", "artificial_intelligence"],
    "laptop": ["computer", "pc", "internet", "hacker"],
    "airplane": ["plane", "jet", "flight", "airline", "aircraft", "passenger_jet", "airliner"],
    "toilet": ["bathroom", "restroom", "wc"],
    "courtroom": ["court", "trial", "supreme_court", "courthouse", "lawsuit"],
    "capitol_building": ["capitol", "congress", "senate", "white_house", "government", "parliament", "hearing_room"],
    "conference_room": ["summit", "meeting_room", "un", "united_nations", "negotiation"],
    "school": ["classroom", "university", "college", "campus", "school_bus"],
    "bank": ["bank_lobby", "vault", "federal_reserve"],
    "ballot_box": ["ballot", "votes", "election"],
    "voting_booth": ["polling_station", "polls"],
    "blackboard": ["chalkboard", "whiteboard", "equation"],
    "microphone": ["mic", "podcast", "radio", "on_air"],
    "briefcase": ["documents", "papers", "suitcase_documents"],
    "hospital": ["clinic", "er", "emergency_room", "hospital_room", "medical_center"],
    "server_room": ["data_center", "datacenter", "servers", "cloud"],
    "supermarket": ["grocery_store", "store", "shop", "groceries", "mall", "retail"],
    "factory": ["plant", "assembly_line", "manufacturing", "warehouse"],
    "weather_center": ["weather", "forecast", "radar", "weather_studio"],
    "medicine": ["syringe", "vaccine", "pills", "drug", "pharmacy"],
    "shopping_cart": ["cart", "shopping"],
    "gas_pump": ["gas_station", "gas_prices", "fuel"],
    "drone": ["quadcopter", "drones"],
    "trophy": ["award", "prize", "cup", "championship"],
    "farm": ["barn", "countryside", "farmland", "ranch"],
    "beach": ["coast", "shore", "seaside"],
    "ocean": ["sea", "open_sea", "water"],
    "flooded_street": ["flood", "flooding", "hurricane", "storm_surge"],
    "forest_fire": ["wildfire", "fire", "forest", "burning_forest"],
    "snowy_town": ["snow", "blizzard", "winter_storm", "winter"],
    "moon_surface": ["moon", "lunar_surface", "mars", "planet_surface"],
    "stadium": ["arena", "sports", "football_field", "soccer_stadium", "game"],
    "dog": ["puppy", "pet", "animal"],
    "tornado": ["twister", "storm"],
    "airport_tarmac": ["airport", "runway", "tarmac"],
    "parade_route": ["parade", "festival", "celebration"],
    "asteroid": ["meteor", "comet", "space_rock", "meteorite"],
    "semi_truck": ["truck", "lorry", "18_wheeler", "trucking"],
    "cargo_ship": ["ship", "container_ship", "tanker", "oil_tanker", "boat"],
    "parade_balloon": ["balloon", "inflatable"],
    "luggage": ["suitcase", "travel", "bags"],
    "oil_barrel": ["oil", "barrel", "crude_oil", "oil_drum"],
    "dining_table": ["dinner", "thanksgiving", "family_dinner", "table", "food"],
    "police_car": ["police", "cop_car", "patrol_car", "squad_car"],
    "night_street": ["neon_street", "night_city", "city_night", "tokyo_street", "downtown_night", "avenue"],
    "back_alley": ["alley", "alleyway", "backstreet"],
    "arcade_hall": ["arcade", "casino", "pachinko", "gambling_hall", "game_hall", "slot_machines"],
    "shop_counter": ["counter", "prize_counter", "shop", "store_counter", "checkout_counter", "pawn_shop"],
    "kiosk_window": ["kiosk", "booth", "window_shop", "ticket_window", "hole_in_the_wall"],
    "hallway": ["corridor", "office_hallway", "government_hallway"],
    "vending_machine": ["vending", "soda_machine"],
    "cat": ["kitten", "lucky_cat"],
    "bucket": ["winnings", "pail"],
    "tokens": ["chips", "gold_bars", "prize_tokens", "casino_chips"],
    "a_frame_sign": ["sign", "sidewalk_sign", "board_sign", "notice"],
    "cash_register": ["register", "till", "checkout"],
    "crates_bottles": ["crates", "beer_crates", "bottles"],
    "game_machine": ["slot_machine", "arcade_machine", "pachinko_machine"],
    "security_camera": ["cctv", "surveillance", "camera"],
    "stack_documents": ["files", "paperwork", "documents_stack", "classified"],
    "red_carpet": ["premiere", "movie_premiere", "awards", "oscars", "hollywood", "celebrity"],
    "movie_theater": ["cinema", "theater", "theatre", "box_office", "movie_hall", "screening"],
    "concert_stage": ["concert", "stage", "music_festival", "tour", "live_music", "festival_stage"],
    "basketball_court": ["basketball", "nba", "court", "arena_court"],
    "football_field": ["football", "nfl", "american_football", "super_bowl", "gridiron"],
    "tv_set_studio": ["talk_show", "tv_show", "late_night", "award_show", "studio_set"],
    "film_camera": ["movie_camera", "camera_rig", "filming", "film"],
    "popcorn": ["snacks", "movie_snacks"],
    "clapperboard": ["clapper", "slate", "movie_set"],
    "sports_ball_set": ["balls", "sports_equipment", "baseball", "soccer_ball"],
}

_META_RE = re.compile(r"export\s+const\s+meta[^=]*=\s*\{(?P<body>.*?)\};", re.S)


def _meta_of(path: Path) -> dict:
    src = path.read_text(encoding="utf-8", errors="replace")
    m = _META_RE.search(src)
    body = m.group("body") if m else ""
    kind = re.search(r"kind\s*:\s*['\"](\w+)['\"]", body)
    desc = re.search(r"description\s*:\s*(['\"`])(.*?)\1", body, re.S)
    return {"kind": kind.group(1) if kind else "prop", "description": (desc.group(2).strip() if desc else "")}


def _designs(folder: Path) -> list[str]:
    return sorted((p.stem for p in folder.glob("*.tsx") if re.fullmatch(r"v\d+", p.stem)), key=lambda s: int(s[1:]))


def scan(base: Path = OBJ_DIR) -> dict:
    out = {}
    if not base.exists():
        return out
    for folder in sorted(p for p in base.iterdir() if p.is_dir() and NAME_RE.match(p.name)):
        designs = _designs(folder)
        if not designs:
            continue
        metas = [_meta_of(folder / f"{d}.tsx") for d in designs]
        out[folder.name] = {"kind": metas[0]["kind"], "description": metas[0]["description"], "designs": designs,
                            "design_notes": {d: m["description"] for d, m in zip(designs, metas)}}
    return out


def load() -> dict:
    return json.loads(LIBRARY.read_text(encoding="utf-8")) if LIBRARY.exists() else {}


def sync() -> dict:
    """Rebuild library.json from the files (keeps aliases) + regenerate registry.ts. Returns the library."""
    old = load()
    lib = scan()
    for name, item in lib.items():
        aliases = set((old.get(name) or {}).get("aliases") or []) | set(DEFAULT_ALIASES.get(name, []))
        item["aliases"] = sorted(set(aliases))
    LIBRARY.write_text(json.dumps(lib, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    write_registry(OBJ_DIR, lib, "REGISTRY", "META")
    return lib


def write_registry(base: Path, lib: dict, table: str, meta: str) -> None:
    lines = ["// AUTO-GENERATED by pipeline/shorts/library.py — do not edit by hand.",
             "/* eslint-disable */"]
    entries, metas, k = [], [], 0
    for name, item in sorted(lib.items()):
        designs = []
        for d in item["designs"]:
            lines.append(f"import o{k}, {{meta as m{k}}} from './{name}/{d}';")
            designs.append(f"{d}: o{k}")
            if d == item["designs"][0]:
                metas.append(f"  {name}: m{k},")
            k += 1
        entries.append(f"  {name}: {{{', '.join(designs)}}},")
    lines += ["", f"export const {table}: Record<string, Record<string, any>> = {{", *entries, "};",
              f"export const {meta}: Record<string, any> = {{", *metas, "};", ""]
    base.mkdir(parents=True, exist_ok=True)
    (base / "registry.ts").write_text("\n".join(lines), encoding="utf-8")


def write_pending_registry(only: dict[str, list[str]] | None = None) -> None:
    """only={name: [designs]} → registry with just those pending files; None/{} → empty (normal renders)."""
    lib = {n: {"designs": ds} for n, ds in (only or {}).items() if ds}
    write_registry(PENDING_DIR, lib, "PENDING", "PENDING_META")


# ───────────────────────────── lookup ─────────────────────────────

def slug(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "_", (text or "").lower()).strip("_")
    return s[:40] if s and s[0].isalpha() else ("obj_" + s)[:40]


def resolve(name: str | None, lib: dict | None = None) -> str | None:
    """Canonical library name for `name` (exact, alias, plural, contained word) or None."""
    if not name:
        return None
    lib = lib if lib is not None else load()
    n = slug(name)
    if n in lib:
        return n
    for cand in (n.rstrip("s"), n[:-2] if n.endswith("es") else n):
        if cand in lib:
            return cand
    for key, item in lib.items():
        if n in item.get("aliases", []) or n.rstrip("s") in item.get("aliases", []):
            return key
    return None


def catalog_text(lib: dict | None = None) -> str:
    lib = lib if lib is not None else load()
    rows = []
    for kind in KINDS:
        rows.append(f"[{kind.upper()}S]")
        for name, item in sorted(lib.items()):
            if item["kind"] == kind:
                notes = "; ".join(f"{d}: {item['design_notes'].get(d, '')[:90]}" for d in item["designs"])
                rows.append(f"- {name} — {item['description'][:140]} | designs: {notes}")
    return "\n".join(rows)


# ───────────────────────────── user code intake ─────────────────────────────

ALLOWED_IMPORTS = {"react", "three", "../../kit"}
FORBIDDEN = [
    (r"\bfetch\s*\(", "network call (fetch)"), (r"XMLHttpRequest", "network call"), (r"\bWebSocket\b", "network call"),
    (r"\brequire\s*\(", "require()"), (r"\bimport\s*\(", "dynamic import()"), (r"\beval\s*\(", "eval"),
    (r"new\s+Function\s*\(", "new Function"), (r"\bprocess\.", "process.*"), (r"\blocalStorage\b", "localStorage"),
    (r"Math\.random\s*\(", "Math.random (use rand(seed) from the kit — renders run in parallel)"),
    (r"\bDate\.now\s*\(|new\s+Date\s*\(", "Date (use t)"), (r"\buseFrame\s*\(", "useFrame (use the t prop)"),
    (r"https?://", "external URL"),
]


def check_code(src: str) -> list[str]:
    """Static rules. Returns a list of problems (empty = OK)."""
    problems = []
    if len(src.encode()) > MAX_FILE_BYTES:
        problems.append(f"file too big ({len(src.encode()) // 1000} KB > {MAX_FILE_BYTES // 1000} KB)")
    for mod in re.findall(r"^\s*import[^;'\"]*?from\s+['\"]([^'\"]+)['\"]", src, re.M):
        if mod not in ALLOWED_IMPORTS:
            problems.append(f"import from '{mod}' not allowed (only react, three, '../../kit')")
    for pat, why in FORBIDDEN:
        if re.search(pat, src):
            problems.append(f"not allowed: {why}")
    if not re.search(r"export\s+default\s+function|export\s+default\s+\w+", src):
        problems.append("missing `export default function ...`")
    if not _META_RE.search(src):
        problems.append("missing `export const meta: ObjectMeta = {...}`")
    else:
        kind = _meta_of_src(src)["kind"]
        if kind not in KINDS:
            problems.append(f"meta.kind must be one of {KINDS}")
    return problems


def _meta_of_src(src: str) -> dict:
    m = _META_RE.search(src)
    body = m.group("body") if m else ""
    kind = re.search(r"kind\s*:\s*['\"](\w+)['\"]", body)
    return {"kind": kind.group(1) if kind else ""}


def _fix_imports(src: str) -> str:
    """Claude sometimes writes the kit path differently — normalise to '../../kit'."""
    return re.sub(r"from\s+['\"](?:\.\.?/)+(?:src/)?kit(?:/index)?(?:\.tsx?)?['\"]", "from '../../kit'", src)


def extract_files(filename: str, data: bytes) -> list[tuple[str, str]]:
    """User upload → [(original_name, source)] — accepts .tsx/.ts/.jsx/.js/.txt or a .zip of them."""
    out = []
    low = filename.lower()
    if low.endswith(".zip"):
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            for info in z.infolist():
                n = info.filename
                if info.is_dir() or "__MACOSX" in n or Path(n).name.startswith("."):
                    continue
                if Path(n).suffix.lower() in (".tsx", ".ts", ".jsx", ".js", ".txt") and info.file_size < MAX_FILE_BYTES * 2:
                    out.append((Path(n).name, z.read(info).decode("utf-8", errors="replace")))
    elif Path(low).suffix in (".tsx", ".ts", ".jsx", ".js", ".txt"):
        out.append((filename, data.decode("utf-8", errors="replace")))
    return sorted(out)


def add_pending(name: str, files: list[tuple[str, str]], replace: bool = False) -> list[str]:
    """Save user code as pending designs v1..vN. Returns the design ids written."""
    folder = PENDING_DIR / name
    if replace and folder.exists():
        shutil.rmtree(folder)
    folder.mkdir(parents=True, exist_ok=True)
    written = []
    for _, src in files:
        if "export" not in src:
            continue
        existing = _designs(folder)
        d = f"v{(int(existing[-1][1:]) if existing else 0) + 1}"
        (folder / f"{d}.tsx").write_text(_fix_imports(src), encoding="utf-8")
        written.append(d)
    return written


def pending() -> dict[str, list[str]]:
    if not PENDING_DIR.exists():
        return {}
    return {p.name: _designs(p) for p in sorted(PENDING_DIR.iterdir()) if p.is_dir() and _designs(p)}


def pending_hash(name: str) -> str:
    import hashlib
    h = hashlib.sha256()
    for d in pending().get(name, []):
        h.update((PENDING_DIR / name / f"{d}.tsx").read_bytes())
    return h.hexdigest()[:16]


def approve(name: str, designs: list[str]) -> list[str]:
    """Move chosen pending designs into the library as the next version numbers. Returns the new design ids."""
    src_dir = PENDING_DIR / name
    dst_dir = OBJ_DIR / name
    dst_dir.mkdir(parents=True, exist_ok=True)
    new = []
    for d in designs:
        f = src_dir / f"{d}.tsx"
        if not f.exists():
            continue
        existing = _designs(dst_dir)
        nd = f"v{(int(existing[-1][1:]) if existing else 0) + 1}"
        text = f.read_text(encoding="utf-8")
        text = re.sub(r"(name\s*:\s*['\"])[^'\"]*(['\"])", rf"\g<1>{name}\g<2>", text, count=1)
        (dst_dir / f"{nd}.tsx").write_text(text, encoding="utf-8")
        new.append(nd)
    discard(name)
    sync()
    return new


def discard(name: str) -> None:
    shutil.rmtree(PENDING_DIR / name, ignore_errors=True)


# ───────────────────────────── prompt for Claude ─────────────────────────────

PROMPT_TEMPLATE = """You are writing 3D object code for an automated YouTube Shorts renderer
(Remotion + React Three Fiber). Make the object below in {n_designs} DIFFERENT designs.

OBJECT NAME : {name}
KIND        : {kind}   ({kind_rule})
WHAT IT IS  : {description}
STORY USE   : {context}

OUTPUT: {n_designs} separate files named {name}_v1.tsx, {name}_v2.tsx, {name}_v3.tsx … (or one .zip).
Each file must be complete and self-contained, in exactly this shape:

```tsx
import React from 'react';
import {{Box, Cyl, Sphere, Cone, Capsule, Torus, Plane, Stick, Screen, Label, Glow,
        Floor, Sky, Stars, Lights, Particles, Shadow, Tree, Road, Grass, Cloud, Car, Fence,
        palette, wave, ease, rand,
        ObjectMeta, ObjectProps}} from '../../kit';

export const meta: ObjectMeta = {{name: '{name}', kind: '{kind}', description: 'one line: what this design looks like'}};

export default function {comp}({{t, text, accent}}: ObjectProps) {{
  return (
    <group>
      {{/* build it from kit pieces */}}
    </group>
  );
}}
```

KIT (the ONLY things you may import; use these helpers instead of raw meshes or geometry):
- Box({{size:[w,h,d], radius}})   rounded box — main building block (radius 0.03–0.2 = toy look)
- Cyl({{r | rTop,rBottom, h, sides, open}})   Cone({{r,h,sides}})   Sphere({{r}})   Capsule({{r,h}})   Torus({{r,tube,arc}})   Plane({{size:[w,h]}})
- Stick({{from:[x,y,z], to:[x,y,z], r, color}})   thin rod between two points (legs, poles, cables, antennas)
- Screen({{w,h,text,sub,bg,fg,frame}})   glowing screen/sign with auto-fitted bold text (TVs, monitors, billboards)
- Label({{text,w,h,color,bg,glow}})   flat text (names, logos, signs)
- Glow({{r,color,intensity}})   light blob (lamps, LEDs, flames)     Particles({{count,area,color,size,t,fall,seed}})  dust/snow/sparks
- Floor({{color,color2,pattern:'plain'|'checker'|'grid'|'tiles',repeat,size}})   Sky({{top,mid,bottom}})   Stars({{t}})   Shadow({{r}})
- WORLD BLOCKS (plain 3D, for outdoor/realistic sets — use them, then add your own story-specific pieces):
  Tree({{position,scale,leaf,leaf2,trunk,seed}}) ~7 tall   Road({{length,width,z0,dashed}}) runs away along −z   Grass({{center,area:[w,d],count,color,avoidX}})
  Cloud({{position,scale}}) (y 12–30, z −25…−55)   Car({{position,rotation,scale,color,kind:'sedan'|'police'|'truck',t}})   Fence({{position,length}})
- Lights({{mood:'day'|'night'|'space'|'studio'|'alarm'|'sunset'|'storm', t}})   — ONLY sets add lights/floor/sky/background
- palette.{{white, offWhite, ink, dark, navy, blue, sky, teal, green, yellow, orange, red, pink, purple, brown, wood, gray, steel, black, screen, glow}}
- wave(t, speed, amount, phase)  ease(t, t0, t1) → 0..1   rand(seed) → 0..1 deterministic

TYPE RULES: position, rotation, Stick.from/to, and Box.size are [number, number, number]. Plane.size is
[number, number]. scale is a number or [number, number, number]. Dimensions and material values are numbers;
metal, flat, and geometry open flags are booleans. Example:
<Box position={{[0, 1, 0]}} size={{[1, 0.5, 0.2]}} color={{palette.dark}} metal />
<Stick from={{[-0.5, 0, 0]}} to={{[0.5, 1, 0]}} r={{0.03}} color={{palette.ink}} />

WORLD RULES:
- y is up, ground is y = 0, 1 unit ≈ 0.5 m. A character is ~2.6 units tall (big round white head, stick limbs).
- Camera looks from +z toward -z, frame is VERTICAL 9:16 (narrow!) — keep things compact horizontally.
- prop: sits on the ground centred on the origin, footprint ≤ 1.6 × 1.6, height 0.4–2.6.
- hero: big subject centred on origin, ≤ 4 wide, ≤ 6 tall (may float above ground).
- set: whole environment. Use <Lights mood="day" t={{t}} />, <Floor/> (or Sky/Stars).
  Keep x ∈ [-2, 2], z ∈ [-1, 3] EMPTY (characters stand there). Walls/backdrop at z ≤ -3, height up to y ≈ 7.
  If the set has a screen/sign, show `text` on it (headline of the scene).
- Animate ONLY with `t` (seconds). Subtle life: blinking lights, gentle bob, rotating parts. No Math.random,
  no Date, no useFrame, no fetch, no external files/URLs/textures, no other imports.
- Style: STYLISED-REALISTIC 3D world (soft light, depth, real-looking forms and restrained wear) — not a toy set.
  Prioritize a recognizable silhouette and functional detail; use 8–24 purposeful kit pieces, not piles of primitives.
  The characters on top are flat 2D cartoon sprites with a black outline, so keep the ground and background in mid-tones
  and avoid pure white/pure black large areas right behind the characters. No text longer than a few words.
- The {n_designs} designs must look clearly different (shape, colour scheme, era/style), all fitting the description.

Reply with only the files.
"""

KIND_RULES = {
    "set": "a whole environment/background the characters stand in",
    "prop": "a medium object standing next to the characters",
    "hero": "a big standalone subject that can fill the frame",
}


def prompt_text(name: str, kind: str, description: str, context: str = "", n_designs: int = 3) -> str:
    kind = kind if kind in KINDS else "prop"
    comp = "".join(w.capitalize() for w in name.split("_")) or "Thing"
    return PROMPT_TEMPLATE.format(name=name, kind=kind, kind_rule=KIND_RULES[kind], description=description or name,
                                  context=context or "general use in news explainer shorts", n_designs=n_designs, comp=comp)
