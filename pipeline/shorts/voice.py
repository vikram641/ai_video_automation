"""Narration audio + exact per-word timing (for word-by-word captions and scene cuts).

TTS order: ElevenLabs (if ELEVENLABS_API_KEY — gives timestamps) → edge-tts (free, gives word boundaries; blocked on
GitHub runners) → Gemini TTS (free tier) + faster-whisper alignment. Last resort: timing estimated from text length.
"""
from __future__ import annotations

import asyncio
import base64
import difflib
import json
import os
import re
import subprocess
import wave
from pathlib import Path

import requests

from ..config import CFG, secret


def cfg() -> dict:
    return (CFG.get("shorts") or {}).get("voice") or {}


def _norm(w: str) -> str:
    return re.sub(r"[^a-z0-9%$]", "", w.lower())


def duration(path: Path) -> float:
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                         capture_output=True, text=True, check=True).stdout.strip()
    return float(out)


# ───────────────────────────── engines ─────────────────────────────

def _elevenlabs(text: str, out: Path) -> tuple[Path, list[dict]]:
    key = secret("ELEVENLABS_API_KEY")
    voice = cfg().get("elevenlabs_voice", "pNInz6obpgDQGcFmaJgB")  # "Adam"
    r = requests.post(f"https://api.elevenlabs.io/v1/text-to-speech/{voice}/with-timestamps",
                      headers={"xi-api-key": key}, timeout=300,
                      json={"text": text, "model_id": cfg().get("elevenlabs_model", "eleven_multilingual_v2")})
    r.raise_for_status()
    body = r.json()
    out = out.with_suffix(".mp3")
    out.write_bytes(base64.b64decode(body["audio_base64"]))
    al = body.get("alignment") or {}
    words, cur, start = [], "", None
    for ch, s, e in zip(al.get("characters", []), al.get("character_start_times_seconds", []),
                        al.get("character_end_times_seconds", [])):
        if ch.isspace():
            if cur:
                words.append({"text": cur, "start": start, "end": e})
            cur, start = "", None
        else:
            start = s if start is None else start
            cur += ch
            last_end = e
    if cur:
        words.append({"text": cur, "start": start, "end": last_end})
    return out, words


def _edge(text: str, out: Path) -> tuple[Path, list[dict]]:
    import edge_tts

    out = out.with_suffix(".mp3")
    words: list[dict] = []

    async def run():
        com = edge_tts.Communicate(text, cfg().get("edge_voice", "en-US-AndrewNeural"), rate=cfg().get("rate", "+6%"),
                                   boundary="WordBoundary")
        with open(out, "wb") as f:
            async for chunk in com.stream():
                if chunk["type"] == "audio":
                    f.write(chunk["data"])
                elif chunk["type"] == "WordBoundary":
                    s = chunk["offset"] / 1e7
                    words.append({"text": chunk["text"], "start": s, "end": s + chunk["duration"] / 1e7})

    asyncio.run(run())
    if not words or out.stat().st_size < 2000:
        raise RuntimeError("edge-tts returned nothing")
    return out, words


def _gemini(text: str, out: Path) -> tuple[Path, list[dict]]:
    import time

    from google.genai import types

    from .. import gemini

    style = cfg().get("gemini_style", "Read this like a smooth, confident YouTube Shorts storyteller — fast-paced (about 3.3 words per second), curious, dry humour, no long pauses:")
    last = None
    for attempt in range(5):
        try:
            resp = gemini.client().models.generate_content(
                model=cfg().get("gemini_model", CFG["voice"].get("gemini_model", "gemini-2.5-flash-preview-tts")),
                contents=f"{style}\n\n{text}",
                config=types.GenerateContentConfig(
                    response_modalities=["AUDIO"],
                    speech_config=types.SpeechConfig(voice_config=types.VoiceConfig(
                        prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name=cfg().get("gemini_voice", "Puck"))))))
            break
        except Exception as e:  # noqa: BLE001
            last = e
            if "429" not in str(e) and "503" not in str(e):
                raise
            time.sleep(30 * (attempt + 1))
    else:
        raise RuntimeError(f"Gemini TTS fail: {last}")
    data = resp.candidates[0].content.parts[0].inline_data
    out = out.with_suffix(".wav")
    if (data.mime_type or "").startswith("audio/wav"):
        out.write_bytes(data.data)
    else:
        with wave.open(str(out), "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(24000)
            w.writeframes(data.data)
    return out, []


# ───────────────────────────── alignment ─────────────────────────────

def _whisper_words(audio: Path) -> list[dict] | None:
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        return None
    import numpy as np

    # audio khud ffmpeg se decode (faster-whisper ka `av` decoder naye av versions par toota hai — 2026-11-29)
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", str(audio), "-f", "s16le", "-ac", "1", "-ar", "16000", "-"],
                         capture_output=True, check=True).stdout
    samples = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768.0
    model = WhisperModel(cfg().get("whisper_model", "base.en"), device="cpu", compute_type="int8")
    segs, _ = model.transcribe(samples, word_timestamps=True, language="en", vad_filter=False)
    return [{"text": w.word.strip(), "start": float(w.start), "end": float(w.end)} for s in segs for w in (s.words or [])]


def align(script_words: list[str], heard: list[dict], total: float) -> list[dict]:
    """Give every script word a time, using recognised/boundary words (difflib match) + interpolation."""
    n = len(script_words)
    times: list[tuple[float, float] | None] = [None] * n
    if heard:
        a = [_norm(w) for w in script_words]
        b = [_norm(w["text"]) for w in heard]
        for blk in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
            for k in range(blk.size):
                h = heard[blk.b + k]
                times[blk.a + k] = (float(h["start"]), float(h["end"]))
    # interpolate gaps by character length
    known = [i for i, t in enumerate(times) if t]
    anchors = [(-1, 0.0)] + [(i, times[i][0]) for i in known] + [(n, total)]
    if not known:  # pure estimate
        anchors = [(-1, 0.15), (n, max(0.5, total - 0.25))]
    out = []
    for (i0, t0), (i1, t1) in zip(anchors, anchors[1:]):
        gap = list(range(i0 + 1, i1))
        if gap:
            start = times[i0][1] if i0 >= 0 and times[i0] else t0
            weights = [len(script_words[i]) + 2 for i in gap]
            span = max(0.05, t1 - start)
            acc = start
            for i, wt in zip(gap, weights):
                d = span * wt / sum(weights)
                times[i] = (acc, acc + d)
                acc += d
    for i, w in enumerate(script_words):
        s, e = times[i]
        out.append({"text": w, "start": round(s, 3), "end": round(max(e, s + 0.08), 3)})
    return out


def synthesize(scenes: list[dict], workdir: Path, user_audio: Path | None = None) -> tuple[Path, list[dict], str]:
    """Returns (audio_path, timed_words[{text,start,end,scene}], engine)."""
    workdir.mkdir(parents=True, exist_ok=True)
    script_words, owner = [], []
    for sc in scenes:
        for w in sc["narration"].split():
            script_words.append(w)
            owner.append(sc["id"])
    text = " ".join(sc["narration"] for sc in scenes)
    base = workdir / "voice"
    audio, heard, engine = None, [], ""
    if user_audio:
        audio, engine = user_audio, "user"
    else:
        engines = []
        if os.environ.get("ELEVENLABS_API_KEY"):
            engines.append(("elevenlabs", _elevenlabs))
        if not os.environ.get("GITHUB_ACTIONS") or cfg().get("edge_on_actions"):
            engines.append(("edge-tts", _edge))
        engines.append(("gemini", _gemini))
        errors = []
        for name, fn in engines:
            try:
                audio, heard = fn(text, base)
                engine = name
                break
            except Exception as e:  # noqa: BLE001
                errors.append(f"{name}: {e}")
                print(f"voice: {name} failed: {e}", flush=True)
        if audio is None:
            raise RuntimeError("Voice nahi bani — " + " | ".join(errors))
    total = duration(audio)
    if not heard:
        heard = _whisper_words(audio) or []
        engine += "+whisper" if heard else "+estimate"
    from .scene_plan import normalize_words
    words = normalize_words(align(script_words, heard, total), total)
    for w, sid in zip(words, owner):
        w["scene"] = sid
    (workdir / "words.json").write_text(json.dumps(words, indent=1))
    return audio, words, engine
