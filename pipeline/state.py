"""JSON state stored in the repo (committed after every tick).

state/pipeline.json            global: telegram offset, user prefs, story list
stories/<id>/story.json        generated story (7 parts, scenes, captions)
stories/<id>/state.json        per-story progress: approval, prepared parts, clips, posts
"""
from __future__ import annotations

import json
from datetime import date, timedelta
from pathlib import Path

from .config import CFG, STATE_DIR, STORIES_DIR


def _read(path: Path, default):
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    return default


def _write(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


GLOBAL_PATH = STATE_DIR / "pipeline.json"


def load_global() -> dict:
    return _read(GLOBAL_PATH, {"telegram_offset": 0, "cast": None, "theme": None, "stories": []})


def save_global(g: dict) -> None:
    _write(GLOBAL_PATH, g)


class Story:
    """A 7-part story with its on-disk story.json + state.json."""

    def __init__(self, story_id: str):
        self.id = story_id
        self.dir = STORIES_DIR / story_id
        self.data: dict = _read(self.dir / "story.json", {})
        self.state: dict = _read(self.dir / "state.json", {})

    @classmethod
    def create(cls, story_id: str, data: dict, start: date) -> "Story":
        s = cls(story_id)
        s.data = data
        s.state = {"start_date": start.isoformat(), "approved": False, "parts": {}}
        s.save()
        return s

    def save(self) -> None:
        _write(self.dir / "story.json", self.data)
        _write(self.dir / "state.json", self.state)

    @property
    def start(self) -> date:
        return date.fromisoformat(self.state["start_date"])

    @property
    def num_parts(self) -> int:
        return len(self.data.get("parts", [])) or CFG["story"]["parts"]

    @property
    def end(self) -> date:
        return self.start + timedelta(days=self.num_parts - 1)

    def part_number_on(self, d: date) -> int | None:
        n = (d - self.start).days + 1
        return n if 1 <= n <= self.num_parts else None

    def part(self, n: int) -> dict:
        return self.data["parts"][n - 1]

    def part_state(self, n: int) -> dict:
        return self.state["parts"].setdefault(str(n), {"clips": {}, "scene_msgs": {}, "images": {}})


def all_stories(g: dict) -> list[Story]:
    return [Story(sid) for sid in g["stories"]]


def story_for(g: dict, d: date) -> Story | None:
    for s in all_stories(g):
        if s.part_number_on(d):
            return s
    return None


def latest_story(g: dict) -> Story | None:
    stories = all_stories(g)
    return max(stories, key=lambda s: s.start) if stories else None
