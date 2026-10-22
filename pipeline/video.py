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
    fade_in: float = 0.2
    fade_out: float = 0.4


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


def detect_watermark(clips: list[Path]) -> tuple[int, int, int] | None:
    """Flow/Veo ka static logo dhoondo: jo edges har clip ke time-average mein maujood hain wahi overlay hai.
    Returns (center_x, center_y, size) in output pixels, or None."""
    import numpy as np
    from PIL import Image, ImageFilter

    W, H = CFG["video"]["width"] // 4, CFG["video"]["height"] // 4
    maps = []
    for clip in clips:
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(clip), "-vf",
                              f"fps=4,scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},format=gray",
                              "-f", "rawvideo", "-"], capture_output=True).stdout
        if not raw:
            continue
        frames = np.frombuffer(raw, np.uint8)[: (len(raw) // (W * H)) * W * H].reshape(-1, H, W).astype(np.float32)
        edges = np.asarray(Image.fromarray(frames.mean(0).astype(np.uint8)).filter(ImageFilter.FIND_EDGES), np.float32)
        maps.append(edges / (edges.max() + 1e-6))
    if len(maps) < 2:
        return None
    common = np.min(np.stack(maps), axis=0)
    common[:8, :] = common[-8:, :] = 0
    common[:, :8] = common[:, -8:] = 0
    if common.max() < 0.25:
        return None
    ys, xs = np.where(common > common.max() * 0.35)
    x0, x1, y0, y1 = xs.min() * 4, xs.max() * 4, ys.min() * 4, ys.max() * 4
    if (x1 - x0) > W or (y1 - y0) > H:  # bahut bada = background static tha, logo nahi
        return None
    return (x0 + x1) // 2, (y0 + y1) // 2, max(x1 - x0, y1 - y0)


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
    edl: dict | None = None,
) -> Path:
    if workdir.exists():
        shutil.rmtree(workdir)
    workdir.mkdir(parents=True)
    vcfg = CFG["video"]
    fade = float(vcfg.get("transition_seconds", 0.4))
    keep_clip_voice = vcfg.get("use_clip_audio", True)
    if edl and voiced_clips_only(part, clips):
        return _build_edited(part, total_parts, clips, edl, workdir, out, music)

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
            clip_audio.append(ClipAudio(clip, t, scene_dur, fade / 2, fade))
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
            clip_audio.append(ClipAudio(clip, t, scene_dur, fade / 2, fade))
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

    return _finish(workdir, part, total_parts, lines, clip_audio, music, total, out, list(clips.values()))


def _finish(workdir: Path, part: dict, total_parts: int, lines: list[Line], clip_audio: list[ClipAudio],
            music: Path | None, total: float, out: Path, clips: list[Path] | None = None) -> Path:
    """video.mp4 (already joined) + text overlays + all audio → final.mp4 → out."""
    vcfg = CFG["video"]
    # 3. Captions / title / watermark as PNG overlays
    badge = vcfg.get("clip_badge") or {}
    spot = None
    if badge.get("enabled") and clips:
        spot = (detect_watermark(clips) if badge.get("auto", True) else None) or (int(badge["x"]), int(badge["y"]), 64)
    texts = _build_overlays(workdir, lines, part, total_parts, total, spot)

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
    if spot and badge.get("remove", True):  # Flow ka ✦ wala chhota hissa blur karke mitao, upar pokopeai text
        cx, cy, size = spot
        pad = max(int(size * 0.35), 10)
        x, y = max(cx - size // 2 - pad, 1), max(cy - size // 2 - pad, 1)
        w = min(size + 2 * pad, vcfg["width"] - x - 1)
        h = min(size + 2 * pad, vcfg["height"] - y - 1)
        filters.append(f"[0:v]delogo=x={x}:y={y}:w={w}:h={h}[dl]")
        vlabel = "dl"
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
                       f"afade=t=in:d={ca.fade_in:.2f},afade=t=out:st={max(ca.duration - ca.fade_out, 0):.2f}:d={ca.fade_out:.2f},"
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


def voiced_clips_only(part: dict, clips: dict[int, Path]) -> bool:
    vcfg = CFG["video"]
    return (vcfg.get("voice_source", "clip") == "clip" and vcfg.get("use_clip_audio", True)
            and all(sc["id"] in clips and has_audio(clips[sc["id"]]) for sc in part["scenes"]))


def _processed_scene(clip: Path, segments: list, out: Path, smooth: bool) -> float:
    """Trim + speed ramps (video setpts / audio atempo) + 1080x1920 normalise. Returns output duration."""
    W, H, fps = CFG["video"]["width"], CFG["video"]["height"], CFG["video"]["fps"]
    filters, pairs, total = [], [], 0.0
    for k, (a, b, sp) in enumerate(segments):
        v = f"[0:v]trim=start={a:.3f}:end={b:.3f},setpts=PTS-STARTPTS"
        if abs(sp - 1.0) > 0.01:
            v += f",setpts=PTS/{sp:.3f}"
            if smooth and sp < 1.0:  # slow-mo: naye beech ke frames banao, jhatke nahi
                v += f",minterpolate=fps={fps}:mi_mode=mci:mc_mode=aobmc:vsbmc=1"
        v += f",fps={fps}[v{k}]"
        aud = f"[0:a]atrim=start={a:.3f}:end={b:.3f},asetpts=PTS-STARTPTS"
        if abs(sp - 1.0) > 0.01:
            aud += f",atempo={sp:.3f}"
        aud += f",aresample=44100[a{k}]"
        filters += [v, aud]
        pairs.append(f"[v{k}][a{k}]")
        total += (b - a) / sp
    filters.append(f"{''.join(pairs)}concat=n={len(segments)}:v=1:a=1[vc][ac]")
    filters.append(f"[vc]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},setsar=1,"
                   "scale=out_range=tv,format=yuv420p[vo]")
    run(["ffmpeg", "-y", "-i", str(clip), "-filter_complex", ";".join(filters), "-map", "[vo]", "-map", "[ac]",
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-r", str(fps), "-c:a", "aac", "-b:a", "192k",
         "-shortest", str(out)])
    return video_duration(out)  # VIDEO stream ki length — xfade offsets isi par (audio thoda lamba hota hai)


def video_duration(path: Path) -> float:
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=duration",
                          "-of", "csv=p=0", str(path)], capture_output=True, text=True).stdout.strip()
    try:
        return float(out)
    except ValueError:
        return duration_of(path)


def _map_time(segments: list, t_src: float) -> float:
    """Original clip time → time inside the processed (trimmed + speed-ramped) scene."""
    out = 0.0
    for a, b, sp in segments:
        if t_src <= a:
            break
        out += (min(t_src, b) - a) / sp
        if t_src <= b:
            break
    return out


def _build_edited(part: dict, total_parts: int, clips: dict[int, Path], edl: dict, workdir: Path,
                  out: Path, music: Path | None) -> Path:
    smooth = CFG["video"].get("smooth_slowmo", True)
    by_id = {c["id"]: c for c in edl["clips"]}
    procs, durs, trans = [], [], []
    for i, sc in enumerate(part["scenes"]):
        c = by_id[sc["id"]]
        proc = workdir / f"proc_{i:02d}.mp4"
        durs.append(_processed_scene(clips[sc["id"]], c["segments"], proc, smooth))
        procs.append(proc)
        tr = c.get("transition")
        if tr is not None:
            d = max(float(tr["duration"]), 0.1)  # "cut" = ~3 frame ka fade (xfade ko kam se kam itna chahiye)
            d = min(d, durs[-1] / 3)
            trans.append(("fade" if tr["type"] == "cut" else tr["type"], round(d, 3)))

    # video: chain of per-cut xfades
    starts, t = [], 0.0
    for i, d in enumerate(durs):
        starts.append(t)
        if i < len(trans):
            t += d - trans[i][1]
    total = starts[-1] + durs[-1]
    if len(procs) == 1:
        shutil.copy(procs[0], workdir / "video.mp4")
    else:
        cmd = ["ffmpeg", "-y"]
        for pth in procs:
            cmd += ["-i", pth.name]
        filters, prev = [], "0:v"
        for i, (ttype, d) in enumerate(trans, start=1):
            label = f"x{i}"
            filters.append(f"[{prev}][{i}:v]xfade=transition={ttype}:duration={d:.3f}:offset={starts[i]:.3f}[{label}]")
            prev = label
        cmd += ["-filter_complex", ";".join(filters), "-map", f"[{prev}]", "-an", "-c:v", "libx264",
                "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-r", str(CFG["video"]["fps"]),
                "video.mp4"]
        run(cmd, cwd=workdir)

    # audio: each processed scene's own voice, crossfaded at the same cuts
    clip_audio = []
    for i, (pth, d) in enumerate(zip(procs, durs)):
        fin = trans[i - 1][1] if i > 0 else 0.05
        fout = trans[i][1] if i < len(trans) else 0.3
        clip_audio.append(ClipAudio(pth.resolve(), starts[i], d, fin, fout))

    # captions inside the real speech window
    lines: list[Line] = []
    for i, sc in enumerate(part["scenes"]):
        dialogue = sc.get("dialogue", [])
        if not dialogue:
            continue
        c = by_id[sc["id"]]
        if c.get("speech"):
            s0, s1 = (_map_time(c["segments"], x) for x in c["speech"])
        else:
            s0, s1 = SCENE_LEAD_IN, max(durs[i] - SCENE_LEAD_IN, SCENE_LEAD_IN + 1.0)
        weights = [max(len(d["line"]), 1) for d in dialogue]
        cur = starts[i] + s0
        for d, w in zip(dialogue, weights):
            dur = (s1 - s0) * w / sum(weights)
            lines.append(Line(None, cur, dur, d["line"]))
            cur += dur
    return _finish(workdir, part, total_parts, lines, clip_audio, music, total, out, list(clips.values()))


def ig_safe(path: Path) -> Path:
    """Instagram-friendly copy: H.264 Main@4.0, 30fps CFR, 2s GOP, ~4.5 Mbps, AAC 48 kHz stereo, faststart."""
    out = path.with_name(path.stem + "_ig.mp4")
    run(["ffmpeg", "-y", "-i", str(path), "-c:v", "libx264", "-profile:v", "main", "-level", "4.0",
         "-pix_fmt", "yuv420p", "-r", "30", "-g", "60", "-keyint_min", "60", "-sc_threshold", "0",
         "-b:v", "4500k", "-maxrate", "5M", "-bufsize", "10M", "-c:a", "aac", "-ar", "48000", "-ac", "2",
         "-b:a", "128k", "-movflags", "+faststart", str(out)])
    return out


def make_thumbnail(image: Path, part: dict, total_parts: int, out: Path) -> Path:
    """Cover: scene image + neeche dark gradient + bada 'Part N/7' aur hook."""
    from PIL import Image, ImageDraw

    W, H = CFG["video"]["width"], CFG["video"]["height"]
    from .images import to_vertical
    base = to_vertical(Image.open(image)).convert("RGBA")
    shade = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(shade)
    for y in range(H // 2, H):  # neeche ki taraf gehra hota gradient
        d.line([(0, y), (W, y)], fill=(0, 0, 0, int(220 * (y - H // 2) / (H // 2))))
    base.alpha_composite(shade)
    title_png, tw, th = overlays.render(f"PART {part['part']}/{total_parts}", out.with_name("thumb_t.png"), 96,
                                        color="#FFD700", stroke=6)
    base.alpha_composite(Image.open(title_png), ((W - tw) // 2, H - 640))
    if part.get("hook"):
        hook_png, hw, hh = overlays.render(part["hook"], out.with_name("thumb_h.png"), 78, stroke=6)
        base.alpha_composite(Image.open(hook_png), ((W - hw) // 2, H - 640 + th + 10))
    mark, mw, _ = overlays.render(CFG["page_name"], out.with_name("thumb_m.png"), 40, color=(255, 255, 255, 220), stroke=2)
    base.alpha_composite(Image.open(mark), ((W - mw) // 2, H - 150))
    base.convert("RGB").save(out, "JPEG", quality=92)
    return out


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


def _build_overlays(workdir: Path, lines: list[Line], part: dict, total_parts: int, total: float,
                    spot: tuple[int, int, int] | None = None) -> list[overlays.Overlay]:
    vcfg = CFG["video"]
    H = vcfg["height"]
    intro = min(3.0, total)
    title_size = int(vcfg.get("title_size", 50))
    out = []
    if vcfg.get("top_mark", False):
        out.append(overlays.top_right(CFG["page_name"], workdir / "ov_mark.png", 34, 0, total))
    if spot:  # Flow logo ki jagah — top-right wale style mein (halka safed, patla outline, box nahi)
        cx, cy, _ = spot
        png, bw, bh = overlays.render(CFG["page_name"], workdir / "ov_badge.png", 38,
                                      color=(255, 255, 255, 200), stroke=2)
        x = min(max(cx - bw // 2, 0), vcfg["width"] - bw)
        out.append(overlays.Overlay(png, x, cy - bh // 2, 0, total))
    out += [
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
