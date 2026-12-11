"""Local English narration adapter; no hosted inference or paid fallback."""
import argparse
import os
from pathlib import Path
import re
import tempfile

MODEL = "KittenML/kitten-tts-mini-0.8"

def chunks(text, limit=100):
    words = text.split()
    if not words:
        raise ValueError("Empty narration")
    result = []
    current = ""
    for word in words:
        if len(word) > limit:
            raise ValueError("Narration contains an oversized word")
        if current and len(current) + len(word) + 1 > limit:
            result.append(current)
            current = ""
        current = (current + " " + word).strip()
    if current:
        result.append(current)
    return result

def synthesize(text, output, voice="expr-voice-2-m", speed=1.0):
    if not re.fullmatch(r"expr-voice-[2-5]-[mf]", voice):
        raise ValueError("Unsupported preset voice")
    if not 0.8 <= speed <= 1.2:
        raise ValueError("Speed outside supported adapter range")
    import numpy as np
    import soundfile as sf
    from kittentts import KittenTTS
    model = KittenTTS(MODEL)
    parts = []
    for chunk in chunks(text):
        audio = np.asarray(model.generate(chunk, voice=voice, speed=speed), dtype=np.float32).reshape(-1)
        if not audio.size or not np.isfinite(audio).all() or not np.any(audio):
            raise RuntimeError("Voice engine returned invalid audio")
        parts.extend((audio, np.zeros(1200, dtype=np.float32)))
    output = Path(output)
    output.parent.mkdir(parents=True, exist_ok=True)
    fd, temp = tempfile.mkstemp(suffix=".wav", dir=output.parent)
    os.close(fd)
    try:
        sf.write(temp, np.concatenate(parts), 24000, subtype="PCM_16")
        os.replace(temp, output)
    finally:
        if os.path.exists(temp):
            os.unlink(temp)
    return output

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("text_file", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--voice", default="expr-voice-2-m")
    args = parser.parse_args()
    print(synthesize(args.text_file.read_text(encoding="utf-8"), args.output, args.voice))
