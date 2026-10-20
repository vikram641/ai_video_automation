"""Final reel assembly with ffmpeg.

Per scene: Kling clip (looped/trimmed) or, if missing, a Ken Burns move over the scene image.
Audio: every dialogue line is TTS'd and placed on an absolute timeline (adelay + amix),
background music underneath. Captions, part title and watermark are burned in via ASS.
"""
from __future__ import annotations

import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path

from . import overlays, tts
from .characters import Character, find
from .config import CFG

LINE_GAP = 0.25
SCENE_LEAD_IN = 0.3
SCENE_TAIL = 0.5


@dataclass
class Line:
    audio: Path
    start: float
    duration: float
    text: str


def run(cmd: list[str], cwd: Path | None = None) -> None:
    proc = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"ffmpeg fail: {' '.join(cmd[:6])}…\n{proc.stderr[-2000:]}")


def duration_of(path: Path) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        capture_output=True, text=True, check=True,
    ).stdout.strip()
    return float(out)


def build_reel(
    part: dict,
    total_parts: int,
    cast: list[Character],
    images: dict[int, Path],
    clips: dict[int, Path],
    workdir: Path,
    out: Path,
    music: Path | None = None,
) -> Path:
    if workdir.exists():
        shutil.rmtree(workdir)
    workdir.mkdir(parents=True)
    vcfg = CFG["video"]

    # 1. Voice lines → timeline
    lines: list[Line] = []
    scene_durations: list[float] = []
    t = 0.0
    for scene in part["scenes"]:
        cursor = t + SCENE_LEAD_IN
        for k, d in enumerate(scene.get("dialogue", [])):
            speaker = find(cast, d.get("speaker", ""))
            voice, pitch = (speaker.voice, speaker.pitch) if speaker else (CFG["voice"]["narrator"], "+0Hz")
            gvoice = speaker.gemini_voice if speaker else CFG["voice"].get("gemini_narrator", "Kore")
            mp3 = tts.speak(d["line"], voice, workdir / f"s{scene['id']}_l{k}.mp3", pitch, gvoice)
            dur = duration_of(mp3)
            lines.append(Line(mp3, cursor, dur, d["line"]))
            cursor += dur + LINE_GAP
        scene_dur = max(vcfg["min_scene_seconds"], cursor - LINE_GAP + SCENE_TAIL - t)
        scene_durations.append(scene_dur)
        t += scene_dur
    total = t

    # 2. One video segment per scene
    segs = []
    for i, (scene, dur) in enumerate(zip(part["scenes"], scene_durations)):
        seg = workdir / f"seg_{i:02d}.mp4"
        sid = scene["id"]
        if sid in clips:
            _clip_segment(clips[sid], dur, seg)
        else:
            _kenburns_segment(images[sid], dur, seg, variant=i)
        segs.append(seg)
    (workdir / "segs.txt").write_text("".join(f"file '{s.name}'\n" for s in segs))
    run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", "segs.txt", "-c", "copy", "video.mp4"], cwd=workdir)

    # 3. Captions / title / watermark as PNG overlays
    texts = _build_overlays(workdir, lines, part, total_parts, total)

    # 4. Overlay text + mix audio
    cmd = ["ffmpeg", "-y", "-i", "video.mp4"]
    for ov in texts:
        cmd += ["-i", ov.png.name]
    for ln in lines:
        cmd += ["-i", ln.audio.name]
    if music:
        cmd += ["-stream_loop", "-1", "-i", str(music)]
    filters, labels = [], []
    vlabel = "0:v"
    for k, ov in enumerate(texts, start=1):
        filters.append(f"[{vlabel}][{k}:v]overlay={ov.x}:{ov.y}:enable='between(t,{ov.start:.3f},{ov.end:.3f})'[v{k}]")
        vlabel = f"v{k}"
    a0 = len(texts) + 1
    for idx, ln in enumerate(lines, start=a0):
        ms = int(ln.start * 1000)
        filters.append(f"[{idx}:a]aresample=44100,adelay={ms}|{ms}[a{idx}]")
        labels.append(f"[a{idx}]")
    if music:
        m = a0 + len(lines)
        filters.append(f"[{m}:a]aresample=44100,volume={vcfg['music_volume']},afade=t=out:st={max(total - 1.5, 0):.2f}:d=1.5[bgm]")
        labels.append("[bgm]")
    if labels:
        filters.append(f"{''.join(labels)}amix=inputs={len(labels)}:normalize=0:duration=longest,atrim=0:{total:.3f}[aout]")
    filters.append(f"[{vlabel}]scale=out_range=tv,format=yuv420p[vout]")
    cmd += ["-filter_complex", ";".join(filters), "-map", "[vout]"]
    if labels:
        cmd += ["-map", "[aout]", "-c:a", "aac", "-b:a", "160k"]
    cmd += [
        "-t", f"{total:.3f}", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
        "-pix_fmt", "yuv420p", "-r", str(vcfg["fps"]), "-movflags", "+faststart", "final.mp4",
    ]
    run(cmd, cwd=workdir)
    out.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy(workdir / "final.mp4", out)
    return out


def _encode_args(dur: float) -> list[str]:
    return ["-t", f"{dur:.3f}", "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
            "-pix_fmt", "yuv420p", "-r", str(CFG["video"]["fps"])]


def _clip_segment(clip: Path, dur: float, out: Path) -> None:
    W, H = CFG["video"]["width"], CFG["video"]["height"]
    vf = f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},fps={CFG['video']['fps']},setsar=1"
    run(["ffmpeg", "-y", "-stream_loop", "-1", "-i", str(clip), "-vf", vf, *_encode_args(dur), str(out)])


def _kenburns_segment(image: Path, dur: float, out: Path, variant: int) -> None:
    W, H, fps = CFG["video"]["width"], CFG["video"]["height"], CFG["video"]["fps"]
    n = max(int(dur * fps), 1)
    moves = [
        (f"1+0.12*on/{n}", "iw/2-(iw/zoom/2)", "ih/2-(ih/zoom/2)"),            # slow zoom in
        (f"1.12-0.12*on/{n}", "iw/2-(iw/zoom/2)", "ih/2-(ih/zoom/2)"),         # slow zoom out
        ("1.12", f"(iw-iw/zoom)*on/{n}", "ih/2-(ih/zoom/2)"),                  # pan right
        ("1.12", f"(iw-iw/zoom)*(1-on/{n})", "ih/2-(ih/zoom/2)"),              # pan left
    ]
    z, x, y = moves[variant % len(moves)]
    vf = (f"scale={W * 3 // 2}:{H * 3 // 2},"
          f"zoompan=z='{z}':x='{x}':y='{y}':d=1:s={W}x{H}:fps={fps},setsar=1,scale=out_range=tv,format=yuv420p")
    run(["ffmpeg", "-y", "-loop", "1", "-framerate", str(fps), "-i", str(image), "-vf", vf, *_encode_args(dur), str(out)])


def _chunks(text: str, max_words: int = 5) -> list[str]:
    words = text.split()
    return [" ".join(words[i:i + max_words]) for i in range(0, len(words), max_words)] or [text]


def _build_overlays(workdir: Path, lines: list[Line], part: dict, total_parts: int, total: float) -> list[overlays.Overlay]:
    H = CFG["video"]["height"]
    intro = min(3.0, total)
    out = [
        overlays.top_right(CFG["page_name"], workdir / "ov_mark.png", 36, 0, total),
        overlays.centered(f"Part {part['part']}/{total_parts}", workdir / "ov_title.png", 64, 250, 0, intro,
                          color="#FFD700", box=(0, 0, 0, 160), stroke=3),
    ]
    if part.get("hook"):
        out.append(overlays.centered(part["hook"], workdir / "ov_hook.png", 60, 380, 0, intro,
                                     box=(0, 0, 0, 150), stroke=3))
    n = 0
    for ln in lines:
        pieces = _chunks(ln.text)
        weights = [max(len(p), 1) for p in pieces]
        t = ln.start
        for piece, w in zip(pieces, weights):
            d = ln.duration * w / sum(weights)
            png, pw, ph = overlays.render(piece, workdir / f"ov_cap{n:03d}.png", 76)
            out.append(overlays.Overlay(png, (CFG["video"]["width"] - pw) // 2, H - 560 - ph, t, t + d))
            t += d
            n += 1
    return out
