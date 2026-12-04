"""Procedural sound design for the 3D news shorts (no asset files, no licences, deterministic).

- `make_sfx(scenes, total_s, out)`  → one WAV the length of the video: whooshes on cuts, pop on stat cards, ka-ching on
  money, crowd murmur in crowded sets, siren on alarm mood, thud on shake.
- `make_bgm(tone, total_s, out)`    → soft documentary-style pad + gentle pulse (light) or slow minor pad (somber).
Used when assets/music/<mood>/ has no mp3 and for the SFX layer always (config shorts.sfx: true).
"""
from __future__ import annotations

import wave
from pathlib import Path

import numpy as np

SR = 44100
FPS = 30
CROWD_SETS = {"stadium", "auditorium", "concert_stage", "arcade_hall", "airport_terminal", "night_street", "city_street"}
RADIO_WORDS = ("radio", "walkie", "control", "mission", "intercom", "headset", "speaker", "transmit")
MONEY_WORDS = ("$", "money", "cash", "bank", "billion", "million", "stock", "chart")


def _env(n: int, a: float, d: float) -> np.ndarray:
    t = np.arange(n) / SR
    return np.minimum(t / max(a, 1e-4), 1.0) * np.exp(-t / max(d, 1e-4))


def _noise(n: int, rng: np.random.Generator) -> np.ndarray:
    return rng.standard_normal(n)


def _lowpass(x: np.ndarray, k: int) -> np.ndarray:
    k = max(1, int(k))
    return np.convolve(x, np.ones(k) / k, mode="same")


def whoosh(rng: np.random.Generator, dur: float = 0.38) -> np.ndarray:
    n = int(SR * dur)
    x = _noise(n, rng)
    sweep = np.linspace(0, 1, n)
    out = np.zeros(n)
    for k in (180, 60, 20, 8):  # crude rising band: blend progressively brighter filtered noise
        w = np.sin(np.pi * np.clip(sweep * 4 - (180 // max(k, 1) % 4), 0, 1)) ** 2
        out += _lowpass(x, k) * w
    return out / (np.abs(out).max() + 1e-6) * np.sin(np.pi * sweep) ** 1.5 * 0.5


def pop(dur: float = 0.14) -> np.ndarray:
    n = int(SR * dur)
    t = np.arange(n) / SR
    f = 520 + 900 * np.exp(-t * 40)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(n, 0.002, 0.04) * 0.5


def ding(f0: float = 1318.5, dur: float = 0.7) -> np.ndarray:
    n = int(SR * dur)
    t = np.arange(n) / SR
    return (np.sin(2 * np.pi * f0 * t) + 0.35 * np.sin(2 * np.pi * f0 * 2.01 * t)) * _env(n, 0.002, 0.18) * 0.35


def kaching() -> np.ndarray:
    a, b = ding(1568, 0.5), ding(2093, 0.9)
    out = np.zeros(int(SR * 1.3))
    out[: len(a)] += a
    s = int(SR * 0.11)
    out[s : s + len(b)] += b
    return out


def crackle(rng: np.random.Generator, dur: float = 0.9) -> np.ndarray:
    """Radio static burst: band-limited noise with random pops, gated like a walkie-talkie click."""
    n = int(SR * dur)
    x = _noise(n, rng) - _lowpass(_noise(n, rng), 6) * 1.6
    gate = (rng.random(n // 220 + 1) > 0.35).repeat(220)[:n].astype(float)
    pops = np.zeros(n)
    for i in rng.integers(0, n, 14):
        pops[i : i + 60] += rng.standard_normal(min(60, n - i)) * 2.0
    env = np.minimum(1, np.arange(n) / (SR * 0.02)) * np.minimum(1, (n - np.arange(n)) / (SR * 0.12))
    y = (x * gate * 0.5 + pops * 0.4) * env
    return y / (np.abs(y).max() + 1e-6) * 0.35


def step(rng: np.random.Generator) -> np.ndarray:
    n = int(SR * 0.16)
    t = np.arange(n) / SR
    return (_lowpass(_noise(n, rng), 14) * 2.2 + np.sin(2 * np.pi * 110 * t)) * _env(n, 0.002, 0.03) * 0.5


def hook_hit() -> np.ndarray:
    """Low impact + short riser at 0 s: marks the hook."""
    n = int(SR * 0.9)
    t = np.arange(n) / SR
    boom = np.sin(2 * np.pi * (70 * np.exp(-t * 3) + 38) * t) * np.exp(-t * 4) * 0.9
    riser = np.sin(2 * np.pi * np.cumsum(200 + 900 * (t / 0.9) ** 2) / SR) * (t / 0.9) ** 2 * 0.12
    return boom + riser


def thud(dur: float = 0.35) -> np.ndarray:
    n = int(SR * dur)
    t = np.arange(n) / SR
    return np.sin(2 * np.pi * (90 * np.exp(-t * 9) + 35) * t) * _env(n, 0.001, 0.09) * 0.8


def siren(dur: float) -> np.ndarray:
    n = int(SR * dur)
    t = np.arange(n) / SR
    f = 700 + 250 * np.sin(2 * np.pi * 1.4 * t)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.12 * np.minimum(1, t * 8) * np.minimum(1, (dur - t) * 8)


def crowd(dur: float, rng: np.random.Generator) -> np.ndarray:
    n = int(SR * dur)
    x = _lowpass(_noise(n, rng), 40) * 0.9 + _lowpass(_noise(n, rng), 140) * 0.9
    swell = 0.6 + 0.4 * np.sin(2 * np.pi * 0.45 * np.arange(n) / SR + rng.uniform(0, 6))
    x = x / (np.abs(x).max() + 1e-6) * swell * 0.16
    return x * np.minimum(1, np.arange(n) / (SR * 0.3)) * np.minimum(1, (n - np.arange(n)) / (SR * 0.3))


def _mix(buf: np.ndarray, snd: np.ndarray, at_s: float, gain: float = 1.0) -> None:
    i = int(at_s * SR)
    if i >= len(buf) or i < 0:
        return
    j = min(len(buf), i + len(snd))
    buf[i:j] += snd[: j - i] * gain


def _write(path: Path, x: np.ndarray) -> Path:
    x = np.tanh(x * 1.1)  # soft clip
    pcm = (np.clip(x, -1, 1) * 32767).astype("<i2")
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    return path


def make_sfx(scenes: list[dict], total_s: float, out: Path, seed: int = 7) -> Path:
    rng = np.random.default_rng(seed)
    buf = np.zeros(int(SR * (total_s + 1.0)))
    prev_set = None
    _mix(buf, hook_hit(), 0.0, 0.8)  # the 3-second hook gets an impact
    for k, sc in enumerate(scenes):
        t0 = sc["from"] / FPS
        dur = sc["duration"] / FPS
        sname = (sc.get("set") or {}).get("name") if sc.get("set") else None
        props = {p.get("name") for p in sc.get("props", [])}
        # location change (or any camera move into a new place) → whoosh just before the cut
        if k > 0 and (sname != prev_set or sc.get("camera") in ("street_low", "follow", "corridor")):
            _mix(buf, whoosh(rng), max(0.0, t0 - 0.12), 0.9)
        if sc.get("stat"):
            _mix(buf, pop(), t0 + 0.2, 0.9)
        blob = " ".join([str(sc.get("stat") or ""), str(sc.get("screen_text") or ""), " ".join(props)]).lower()
        if any(w in blob for w in MONEY_WORDS):
            _mix(buf, kaching(), t0 + 0.25, 0.7)
        if any(w in " ".join(props | {str(sname)}).lower() for w in RADIO_WORDS):
            _mix(buf, crackle(rng), t0 + 0.1, 0.8)
        walk = [c for c in sc.get("characters", []) if c.get("action") in ("walk", "run")]
        if walk:  # footsteps while somebody walks/runs (≈ 2 steps per second, up to 4 s)
            gap = 0.28 if any(c.get("action") == "run" for c in walk) else 0.5
            for j in range(int(min(dur, 4.0) / gap)):
                _mix(buf, step(rng), t0 + 0.15 + j * gap, 0.7)
        if sc.get("camera") == "shake":
            _mix(buf, thud(), t0 + 0.05, 0.8)
        if sc.get("mood") == "alarm":
            _mix(buf, siren(min(dur, 2.2)), t0, 1.0)
        if sname in CROWD_SETS:
            _mix(buf, crowd(dur + 0.3, rng), t0, 1.0)
        prev_set = sname
    return _write(out, buf)


# ───────────────────────────── background music ─────────────────────────────
# light: C major pad (C–Am–F–G); somber: A minor pad (Am–F–C–E). 1 chord per 2 bars at ~86 BPM.
CHORDS = {
    "light": [[261.6, 329.6, 392.0], [220.0, 261.6, 329.6], [174.6, 220.0, 261.6], [196.0, 246.9, 293.7]],
    "serious": [[220.0, 261.6, 329.6], [174.6, 220.0, 261.6], [196.0, 246.9, 293.7], [164.8, 207.7, 246.9]],
    "somber": [[220.0, 261.6, 329.6], [174.6, 220.0, 261.6], [261.6, 329.6, 392.0], [164.8, 207.7, 246.9]],
    # explainer: low minor drone (A–E♭ tritone colour) + slow heartbeat pulse = "something is about to go wrong"
    "suspense": [[110.0, 130.8, 155.6], [98.0, 116.5, 138.6], [110.0, 130.8, 155.6], [103.8, 123.5, 146.8]],
}


def make_bgm(tone: str, total_s: float, out: Path) -> Path:
    tone = tone if tone in CHORDS else "light"
    n = int(SR * (total_s + 1.0))
    t = np.arange(n) / SR
    bpm = {"light": 86, "suspense": 76}.get(tone, 64)
    bar = 4 * 60 / bpm
    x = np.zeros(n)
    chords = CHORDS[tone]
    for i in range(int(total_s / (2 * bar)) + 2):
        a, b = int(i * 2 * bar * SR), min(n, int((i + 1) * 2 * bar * SR + SR * 0.4))
        if a >= n:
            break
        seg = t[a:b] - t[a]
        env = np.minimum(1, seg / 0.5) * np.minimum(1, (t[b - 1] - t[a:b] + 0.4) / 0.8)
        ch = chords[i % 4]
        for f in ch:
            x[a:b] += (np.sin(2 * np.pi * f * seg) + 0.3 * np.sin(2 * np.pi * f * 2 * seg + 0.5)) * env * 0.12
        x[a:b] += np.sin(2 * np.pi * (ch[0] / 2) * seg) * env * 0.14  # bass
    if tone in ("light", "suspense"):  # soft pulse on every beat (suspense: heartbeat double-thump)
        beat = 60 / bpm
        for k in range(int(total_s / beat) + 1):
            i = int(k * beat * SR)
            m = min(n - i, int(SR * 0.12))
            if m > 0:
                x[i : i + m] += np.sin(2 * np.pi * 70 * np.arange(m) / SR) * np.exp(-np.arange(m) / (SR * 0.03)) * (0.15 if tone == "light" else 0.22)
                if tone == "suspense" and i + int(SR * 0.18) + m < n:
                    j = i + int(SR * 0.18)
                    x[j : j + m] += np.sin(2 * np.pi * 62 * np.arange(m) / SR) * np.exp(-np.arange(m) / (SR * 0.03)) * 0.14
    x /= np.abs(x).max() + 1e-6
    return _write(out, x * 0.8)
