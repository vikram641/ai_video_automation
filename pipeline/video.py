"""Final reel assembly with ffmpeg.

Per scene: the user's clip (Flow/Veo, looped/trimmed) or, if missing, a Ken Burns move over the scene image.
Scenes are joined with short crossfades.
Audio: if a clip already has its own voice (Veo speaks the dialogue with lip-sync), the clip's audio is kept
and the character lines become captions only; narrator lines (and scenes without a clip) are TTS'd and placed
on an absolute timeline (adelay + amix). Background music underneath. Text is burned in as PNG overlays.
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
    audio: Path | None  # None = caption only (voice comes from the clip itself)
    start: float
    duration: float
    text: str


@dataclass
class ClipAudio:
    path: Path
    start: float
    duration: float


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


def has_audio(path: Path) -> bool:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", str(path)],
        capture_output=True, text=True,
    ).stdout.strip()
    return bool(out)


def _tts_line(d: dict, cast: list[Character], out: Path) -> tuple[Path, float]:
    speaker = find(cast, d.get("speaker", ""))
    voice, pitch = (speaker.voice, speaker.pitch) if speaker else (CFG["voice"]["narrator"], "+0Hz")
    gvoice = speaker.gemini_voice if speaker else CFG["voice"].get("gemini_narrator", "Kore")
    audio = tts.speak(d["line"], voice, out, pitch, gvoice)
    return audio, duration_of(audio)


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
    fade = float(vcfg.get("transition_seconds", 0.4))
    keep_clip_voice = vcfg.get("use_clip_audio", True)

    # 1. Timeline: scene durations, voice lines, clip audio
    lines: list[Line] = []
    clip_audio: list[ClipAudio] = []
    durations: list[float] = []
    starts: list[float] = []
    t = 0.0
    for scene in part["scenes"]:
        sid = scene["id"]
        dialogue = scene.get("dialogue", [])
        clip = clips.get(sid)
        own_voice = bool(clip and keep_clip_voice and has_audio(clip))
        starts.append(t)
        if own_voice and vcfg.get("voice_source", "clip") == "clip":
            # saari awaaz (dialogue + narrator) clip mein hai — sirf captions, koi TTS nahi
            clip_len = min(duration_of(clip), float(vcfg.get("max_clip_seconds", 8.0)))
            scene_dur = max(clip_len, fade + 0.5)
            if dialogue:
                span = max(scene_dur - 2 * SCENE_LEAD_IN, 1.0)
                weights = [max(len(d["line"]), 1) for d in dialogue]
                c = t + SCENE_LEAD_IN
                for d, w in zip(dialogue, weights):
                    dur = span * w / sum(weights)
                    lines.append(Line(None, c, dur, d["line"]))
                    c += dur
            clip_audio.append(ClipAudio(clip, t, scene_dur))
            durations.append(scene_dur)
            t += scene_dur - _fade_after(part, len(durations) - 1, fade)
            continue
        cursor = t + SCENE_LEAD_IN
        if own_voice:
            clip_len = min(duration_of(clip), float(vcfg.get("max_clip_seconds", 8.0)))
            spoken = [d for d in dialogue if d.get("speaker") != "Narrator"]
            narr = [d for d in dialogue if d.get("speaker") == "Narrator"]
            for k, d in enumerate(narr):  # narrator over the clip
                audio, dur = _tts_line(d, cast, workdir / f"s{sid}_n{k}.mp3")
                lines.append(Line(audio, cursor, dur, d["line"]))
                cursor += dur + LINE_GAP
            scene_dur = max(clip_len, cursor - LINE_GAP + SCENE_TAIL - t)
            if spoken:  # captions spread over the clip, the voice is already in it
                span = max(scene_dur - 2 * SCENE_LEAD_IN, 1.0)
                weights = [max(len(d["line"]), 1) for d in spoken]
                c = t + SCENE_LEAD_IN
                for d, w in zip(spoken, weights):
                    dur = span * w / sum(weights)
                    lines.append(Line(None, c, dur, d["line"]))
                    c += dur
            clip_audio.append(ClipAudio(clip, t, scene_dur))
        else:
            for k, d in enumerate(dialogue):
                audio, dur = _tts_line(d, cast, workdir / f"s{sid}_l{k}.mp3")
                lines.append(Line(audio, cursor, dur, d["line"]))
                cursor += dur + LINE_GAP
            scene_dur = max(vcfg["min_scene_seconds"], cursor - LINE_GAP + SCENE_TAIL - t)
        scene_dur = max(scene_dur, fade + 0.5)
        durations.append(scene_dur)
        t += scene_dur - _fade_after(part, len(durations) - 1, fade)  # next scene starts during the crossfade
    total = starts[-1] + durations[-1]

    # 2. One video segment per scene, joined with crossfades
    segs = []
    for i, (scene, dur) in enumerate(zip(part["scenes"], durations)):
        seg = workdir / f"seg_{i:02d}.mp4"
        sid = scene["id"]
        if sid in clips:
            _clip_segment(clips[sid], dur, seg)
        else:
            _kenburns_segment(images[sid], dur, seg, variant=i)
        segs.append(seg)
    _join(segs, durations, part, fade, workdir)

    # 3. Captions / title / watermark as PNG overlays
    texts = _build_overlays(workdir, lines, part, total_parts, total)

    # 4. Overlay text + mix audio
    voiced = [ln for ln in lines if ln.audio]
    cmd = ["ffmpeg", "-y", "-i", "video.mp4"]
    for ov in texts:
        cmd += ["-i", ov.png.name]
    for ln in voiced:
        cmd += ["-i", ln.audio.name]
    for ca in clip_audio:
        cmd += ["-i", str(ca.path)]
    if music:
        cmd += ["-stream_loop", "-1", "-i", str(music)]
    filters, labels = [], []
    vlabel = "0:v"
    for k, ov in enumerate(texts, start=1):
        filters.append(f"[{vlabel}][{k}:v]overlay={ov.x}:{ov.y}:enable='between(t,{ov.start:.3f},{ov.end:.3f})'[v{k}]")
        vlabel = f"v{k}"
    idx = len(texts) + 1
    for ln in voiced:
        ms = int(ln.start * 1000)
        filters.append(f"[{idx}:a]aresample=44100,adelay={ms}|{ms}[a{idx}]")
        labels.append(f"[a{idx}]")
        idx += 1
    for ca in clip_audio:
        ms = int(ca.start * 1000)
        filters.append(f"[{idx}:a]atrim=0:{ca.duration:.3f},asetpts=PTS-STARTPTS,aresample=44100,"
                       f"afade=t=in:d={fade / 2:.2f},afade=t=out:st={max(ca.duration - fade, 0):.2f}:d={fade:.2f},"
                       f"volume={vcfg.get('clip_volume', 1.0)},adelay={ms}|{ms}[a{idx}]")
        labels.append(f"[a{idx}]")
        idx += 1
    if music:
        filters.append(f"[{idx}:a]aresample=44100,volume={vcfg['music_volume']},afade=t=out:st={max(total - 1.5, 0):.2f}:d=1.5[bgm]")
        labels.append("[bgm]")
    if labels:
        filters.append(f"{''.join(labels)}amix=inputs={len(labels)}:normalize=0:duration=longest,atrim=0:{total:.3f}[aout]")
    filters.append(f"[{vlabel}]scale=out_range=tv,format=yuv420p[vout]")
    cmd += ["-filter_complex", ";".join(filters), "-map", "[vout]"]
    if labels:
        cmd += ["-map", "[aout]", "-c:a", "aac", "-b:a", "160k"]
    cmd += [
        "-t", f"{total:.3f}", "-c:v", "libx264", "-preset", "medium", "-crf", "21",
        "-maxrate", str(vcfg.get("max_bitrate", "6M")), "-bufsize", "12M",
        "-pix_fmt", "yuv420p", "-r", str(vcfg["fps"]), "-movflags", "+faststart", "final.mp4",
    ]
    run(cmd, cwd=workdir)
    out.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy(workdir / "final.mp4", out)
    return out


def _transition(part: dict, i: int) -> str:
    """Scene i → i+1: same place = soft dissolve; place/time change = fade through black."""
    scenes = part["scenes"]
    if i + 1 >= len(scenes):
        return ""
    a, b = scenes[i].get("location"), scenes[i + 1].get("location")
    return "dissolve" if (a and a == b) else "fadeblack"


def _fade_after(part: dict, i: int, fade: float) -> float:
    if fade <= 0 or i + 1 >= len(part["scenes"]):
        return 0.0
    return fade if _transition(part, i) == "dissolve" else fade * 1.5


def preview_copy(path: Path, limit_mb: float = 48) -> Path:
    """Telegram bot 50 MB se badi video nahi bhejta → zaroorat ho to halki 720p copy."""
    if path.stat().st_size <= limit_mb * 1024 * 1024:
        return path
    small = path.with_name(path.stem + "_preview.mp4")
    run(["ffmpeg", "-y", "-i", str(path), "-vf", "scale=720:-2", "-c:v", "libx264", "-preset", "veryfast",
         "-crf", "26", "-maxrate", "3M", "-bufsize", "6M", "-c:a", "aac", "-b:a", "128k",
         "-movflags", "+faststart", str(small)])
    return small


def _join(segs: list[Path], durations: list[float], part: dict, fade: float, workdir: Path) -> None:
    if fade <= 0 or len(segs) == 1:
        (workdir / "segs.txt").write_text("".join(f"file '{s.name}'\n" for s in segs))
        run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", "segs.txt", "-c", "copy", "video.mp4"], cwd=workdir)
        return
    cmd = ["ffmpeg", "-y"]
    for s in segs:
        cmd += ["-i", s.name]
    filters, prev, offset = [], "0:v", 0.0
    for i in range(1, len(segs)):
        f = _fade_after(part, i - 1, fade)
        offset += durations[i - 1] - f
        label = f"x{i}"
        filters.append(f"[{prev}][{i}:v]xfade=transition={_transition(part, i - 1)}:duration={f:.2f}"
                       f":offset={offset:.3f}[{label}]")
        prev = label
    cmd += ["-filter_complex", ";".join(filters), "-map", f"[{prev}]", "-an", "-c:v", "libx264",
            "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-r", str(CFG["video"]["fps"]), "video.mp4"]
    run(cmd, cwd=workdir)


def _encode_args(dur: float) -> list[str]:
    return ["-t", f"{dur:.3f}", "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
            "-pix_fmt", "yuv420p", "-r", str(CFG["video"]["fps"])]


def _clip_segment(clip: Path, dur: float, out: Path) -> None:
    W, H = CFG["video"]["width"], CFG["video"]["height"]
    vf = (f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},fps={CFG['video']['fps']},setsar=1,"
          "scale=out_range=tv,format=yuv420p")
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
    vcfg = CFG["video"]
    H = vcfg["height"]
    intro = min(3.0, total)
    title_size = int(vcfg.get("title_size", 50))
    out = [
        overlays.top_right(CFG["page_name"], workdir / "ov_mark.png", 34, 0, total),
        overlays.centered(f"Part {part['part']}/{total_parts}", workdir / "ov_title.png", title_size, 250, 0, intro,
                          color="#FFD700", box=(0, 0, 0, 160), stroke=3),
    ]
    if part.get("hook"):
        out.append(overlays.centered(part["hook"], workdir / "ov_hook.png", int(title_size * 0.9),
                                     250 + title_size * 2, 0, intro, box=(0, 0, 0, 150), stroke=3))
    if not vcfg.get("captions", True):
        return out
    size = int(vcfg.get("caption_size", 52))
    bottom = int(vcfg.get("caption_bottom", 420))
    n = 0
    for ln in lines:
        pieces = _chunks(ln.text)
        weights = [max(len(p), 1) for p in pieces]
        t = ln.start
        for piece, w in zip(pieces, weights):
            d = ln.duration * w / sum(weights)
            png, pw, ph = overlays.render(piece, workdir / f"ov_cap{n:03d}.png", size, stroke=4)
            out.append(overlays.Overlay(png, (vcfg["width"] - pw) // 2, H - bottom - ph, t, t + d))
            t += d
            n += 1
    return out
