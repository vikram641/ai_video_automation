"""Media storage. Two kinds of references:
- Telegram file_id (user ne bot ko bheja)            → telegram getFile (≤ 20 MB)
- "gh:<release-tag>/<asset-name>" (zip/folder import) → private GitHub Release asset, via `gh` CLI
GitHub Releases = chupchap storage (Telegram par spam nahi), Actions mein GH_TOKEN se download."""
from __future__ import annotations

import os
import shutil
import subprocess
import tempfile
from pathlib import Path

from . import telegram as tg
from .config import CFG


def repo() -> str:
    return os.environ.get("GITHUB_REPOSITORY") or CFG.get("storage_repo", "vikram641/ai_video_automation")


def is_gh(ref: str | None) -> bool:
    return bool(ref) and ref.startswith("gh:")


def _gh(*args: str, check: bool = True) -> subprocess.CompletedProcess:
    return subprocess.run(["gh", *args, "-R", repo()], capture_output=True, text=True, check=check)


def ensure_release(tag: str) -> None:
    if _gh("release", "view", tag, check=False).returncode != 0:
        _gh("release", "create", tag, "--title", tag, "--notes", "pokopeai media storage (auto)", "--latest=false")


def put(path: Path, tag: str, name: str) -> str:
    """Upload as <name> into release <tag> (overwrites). Returns the gh: reference."""
    ensure_release(tag)
    with tempfile.TemporaryDirectory() as d:
        staged = Path(d) / name
        shutil.copy(path, staged)
        _gh("release", "upload", tag, str(staged), "--clobber")
    return f"gh:{tag}/{name}"


def fetch(ref: str, out: Path) -> Path:
    """Download any stored media reference to `out`."""
    out.parent.mkdir(parents=True, exist_ok=True)
    if is_gh(ref):
        tag, name = ref[3:].split("/", 1)
        _gh("release", "download", tag, "-p", name, "-O", str(out), "--clobber")
        return out
    return tg.download(ref, out)


def release_tag(story_id: str) -> str:
    prefix = "sandbox-media-" if os.environ.get("PIPELINE_SANDBOX") else "media-"
    return f"{prefix}{story_id}"[:100]
