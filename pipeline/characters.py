"""Characters live in characters/<slug>/ — character.yaml + ref_*.png images."""
from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

import yaml

from .config import CFG, CHARACTERS_DIR


@dataclass
class Character:
    slug: str
    name: str
    species: str
    look: str
    personality: str
    voice: str
    pitch: str
    gemini_voice: str
    ref_images: list[Path] = field(default_factory=list)
    folder: Path | None = None

    @property
    def ref_images_dir(self) -> Path:
        return self.folder or CHARACTERS_DIR / self.slug


def load(slug: str, base: Path = CHARACTERS_DIR) -> Character:
    folder = base / slug
    meta = yaml.safe_load((folder / "character.yaml").read_text(encoding="utf-8"))
    refs = sorted(p for p in folder.iterdir() if p.name.startswith("ref") and p.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp"})
    return Character(
        slug=slug,
        name=meta["name"],
        species=meta.get("species", ""),
        look=" ".join(meta["look"].split()),
        personality=meta.get("personality", ""),
        voice=meta.get("voice") or CFG["voice"]["narrator"],
        pitch=meta.get("pitch") or "+0Hz",
        gemini_voice=meta.get("gemini_voice") or "Charon",
        ref_images=refs,
        folder=folder,
    )


def all_slugs() -> list[str]:
    return sorted(p.name for p in CHARACTERS_DIR.iterdir() if (p / "character.yaml").exists())


def load_cast(slugs: list[str] | None) -> list[Character]:
    available = all_slugs()
    chosen = [s for s in (slugs or available) if s in available] or available
    return [load(s) for s in chosen]


def snapshot(slugs: list[str], story_dir: Path) -> None:
    """Story shuru hote hi uske characters (yaml + ref image) story folder mein freeze — poori story mein same look."""
    import shutil

    for slug in slugs:
        src, dst = CHARACTERS_DIR / slug, story_dir / "cast" / slug
        if src.exists() and not dst.exists():
            shutil.copytree(src, dst)


def load_story_cast(story_dir: Path, slugs: list[str] | None) -> list[Character]:
    """Story ka frozen cast; snapshot na ho (purani story) to abhi bana ke wahi use karo."""
    snap = story_dir / "cast"
    slugs = slugs or all_slugs()
    snapshot(slugs, story_dir)
    return [load(s, snap) for s in slugs if (snap / s / "character.yaml").exists()]


def find(cast: list[Character], name: str) -> Character | None:
    key = name.strip().lower()
    for c in cast:
        if key in (c.slug.lower(), c.name.lower()):
            return c
    return None
