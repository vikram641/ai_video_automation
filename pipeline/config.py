"""Config, secrets, paths and time helpers."""
from __future__ import annotations

import os
from datetime import date, datetime, time
from pathlib import Path
from zoneinfo import ZoneInfo

import yaml

ROOT = Path(__file__).resolve().parent.parent
CHARACTERS_DIR = ROOT / "characters"
ASSETS_DIR = ROOT / "assets"
# PIPELINE_SANDBOX=1 → local test: alag stories/state (gitignored), asli story ko haath nahi lagta
_BASE = ROOT / "sandbox" if os.environ.get("PIPELINE_SANDBOX") else ROOT
STORIES_DIR = _BASE / "stories"
STATE_DIR = _BASE / "state"
WORK_DIR = _BASE / "work"  # temp files, gitignored


def _load_dotenv() -> None:
    env_file = ROOT / ".env"
    if not env_file.exists():
        return
    for line in env_file.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        os.environ.setdefault(key.strip(), value.strip())


_load_dotenv()

with open(ROOT / "config.yaml", encoding="utf-8") as f:
    CFG: dict = yaml.safe_load(f)

TZ = ZoneInfo(CFG.get("timezone", "Asia/Kolkata"))


def secret(name: str, required: bool = True) -> str:
    value = os.environ.get(name, "").strip()
    if required and not value:
        raise RuntimeError(f"Secret {name} set nahi hai (.env ya GitHub Secrets mein daalo)")
    return value


def now() -> datetime:
    override = os.environ.get("PIPELINE_NOW")  # testing: "2026-10-21T19:05"
    if override:
        return datetime.fromisoformat(override).replace(tzinfo=TZ)
    return datetime.now(TZ)


def today() -> date:
    return now().date()


def at(key: str) -> time:
    hh, mm = CFG["schedule"][key].split(":")
    return time(int(hh), int(mm))


def is_past(key: str) -> bool:
    return now().time() >= at(key)
