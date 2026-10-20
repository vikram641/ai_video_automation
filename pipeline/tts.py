"""Hindi voiceover. edge-tts (free, no key) first; if Microsoft blocks the server (it does from GitHub Actions),
switch to Gemini TTS (free tier) for the rest of the reel."""
from __future__ import annotations

import asyncio
import time
import wave
from pathlib import Path

import edge_tts

from .config import CFG, secret

_edge_ok = True  # ek baar fail hua to is run mein dobara try nahi


async def _save(text: str, voice: str, pitch: str, out: Path) -> None:
    await edge_tts.Communicate(text, voice, rate=CFG["voice"]["rate"], pitch=pitch).save(str(out))


def speak(text: str, voice: str, out: Path, pitch: str = "+0Hz", gemini_voice: str | None = None) -> Path:
    """Returns the written audio file (mp3 from edge-tts, wav from Gemini)."""
    global _edge_ok
    if _edge_ok:
        for attempt in range(2):
            try:
                asyncio.run(_save(text, voice, pitch, out))
                return out
            except Exception:  # noqa: BLE001 — handshake/403/network: Gemini par jao
                time.sleep(2)
        _edge_ok = False
        print("edge-tts unavailable → Gemini TTS", flush=True)
    return _gemini(text, gemini_voice or CFG["voice"].get("gemini_narrator", "Kore"), out.with_suffix(".wav"))


def _gemini(text: str, voice: str, out: Path) -> Path:
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=secret("GEMINI_API_KEY"))
    style = CFG["voice"].get("gemini_style", "Say this in natural, expressive Hindi:")
    for attempt in range(6):
        try:
            resp = client.models.generate_content(
                model=CFG["voice"].get("gemini_model", "gemini-2.5-flash-preview-tts"),
                contents=f"{style} {text}",
                config=types.GenerateContentConfig(
                    response_modalities=["AUDIO"],
                    speech_config=types.SpeechConfig(voice_config=types.VoiceConfig(
                        prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name=voice)))),
            )
            break
        except Exception as e:  # noqa: BLE001 — free tier rate limit: thoda ruk ke retry
            if "429" not in str(e) or attempt == 5:
                raise
            time.sleep(20)
    data = resp.candidates[0].content.parts[0].inline_data
    if (data.mime_type or "").startswith("audio/wav"):
        out.write_bytes(data.data)
    else:  # raw 16-bit PCM, 24 kHz mono
        with wave.open(str(out), "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(24000)
            w.writeframes(data.data)
    return out
