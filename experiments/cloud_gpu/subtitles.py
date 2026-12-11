"""Local Whisper subtitle generation with word timestamps."""
from pathlib import Path
import json
import os
import tempfile

def transcribe(audio, output, model_name="base.en", language="en"):
    import whisper
    model = whisper.load_model(model_name, device="cpu")
    result = model.transcribe(str(audio), word_timestamps=True, fp16=False, language=language)
    words = []
    for segment in result.get("segments", []):
        for word in segment.get("words", []):
            start, end = float(word["start"]), float(word["end"])
            if 0 <= start < end and word["word"].strip():
                words.append({"start":start,"end":end,"word":word["word"].strip()})
    if not words:
        raise RuntimeError("No valid subtitle timestamps")
    output = Path(output)
    output.parent.mkdir(parents=True, exist_ok=True)
    fd, temp = tempfile.mkstemp(dir=output.parent)
    try:
        with os.fdopen(fd,"w",encoding="utf-8") as f:
            json.dump(words,f,ensure_ascii=False)
        os.replace(temp,output)
    finally:
        if os.path.exists(temp):
            os.unlink(temp)
    return words

def timestamp(seconds):
    ms = round(seconds*1000)
    h, ms = divmod(ms,3600000)
    m, ms = divmod(ms,60000)
    s, ms = divmod(ms,1000)
    return f"{h:02}:{m:02}:{s:02},{ms:03}"

def write_srt(words, output):
    groups = []
    for word in words:
        if not groups or len(groups[-1]) >= 5 or word["start"]-groups[-1][-1]["end"] > 0.5:
            groups.append([])
        groups[-1].append(word)
    lines = []
    for i, group in enumerate(groups,1):
        lines.append(f"{i}\n{timestamp(group[0]['start'])} --> {timestamp(group[-1]['end'])}\n"+" ".join(w["word"] for w in group))
    Path(output).write_text("\n\n".join(lines)+"\n",encoding="utf-8")


def burn_srt(video, srt, output):
    """Burn captions using a fixed relative subtitle filename to avoid filter escaping."""
    import shutil
    import subprocess
    output = Path(output).resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as folder:
        root = Path(folder)
        shutil.copyfile(srt, root / "captions.srt")
        temp = root / "captioned.mp4"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(Path(video).resolve()),
                        "-vf", "subtitles=captions.srt:force_style='FontSize=20,Outline=2,Alignment=2,MarginV=45'",
                        "-c:v", "libx264", "-crf", "18", "-preset", "fast",
                        "-c:a", "copy", str(temp)], cwd=root, check=True, timeout=600)
        subprocess.run(["ffmpeg", "-v", "error", "-xerror", "-i", str(temp),
                        "-f", "null", "-"], check=True, timeout=180)
        os.replace(temp, output)
    return output
