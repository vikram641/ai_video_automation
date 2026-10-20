"""Hindi voiceover with edge-tts (free, no API key)."""
from __future__ import annotations

import asyncio
from pathlib import Path

import edge_tts

from .config import CFG


async def _save(text: str, voice: str, pitch: str, out: Path) -> None:
    await edge_tts.Communicate(text, voice, rate=CFG["voice"]["rate"], pitch=pitch).save(str(out))


def speak(text: str, voice: str, out: Path, pitch: str = "+0Hz") -> Path:
    asyncio.run(_save(text, voice, pitch, out))
    return out
