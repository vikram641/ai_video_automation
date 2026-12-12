"""Local VoxCPM2 synthetic voice design; run in an isolated Python 3.10–3.12 environment."""
import argparse
from pathlib import Path
import os
import tempfile

def synthesize(text, output, *, description="", seed=42):
    if not text.strip():
        raise ValueError("Empty narration")
    if "(" in description or ")" in description:
        raise ValueError("Voice description cannot contain parentheses")
    import torch
    import numpy as np
    import soundfile as sf
    from voxcpm import VoxCPM
    model = VoxCPM.from_pretrained("openbmb/VoxCPM2", load_denoiser=False)
    prompt = f"({description}){text}" if description else text
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)
    audio = np.asarray(model.generate(text=prompt, cfg_value=2.0,
                                      inference_timesteps=10), dtype=np.float32).reshape(-1)
    if not audio.size or not np.isfinite(audio).all() or not np.any(audio):
        raise RuntimeError("Invalid generated narration")
    rate = int(model.tts_model.sample_rate)
    if rate <= 0:
        raise RuntimeError("Invalid sample rate")
    output = Path(output)
    output.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(suffix=".wav", dir=output.parent)
    os.close(fd)
    try:
        sf.write(tmp, audio, rate, subtype="PCM_16")
        os.replace(tmp, output)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)
    return output

if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("text_file", type=Path)
    p.add_argument("output", type=Path)
    p.add_argument("--description", default="")
    p.add_argument("--seed", type=int, default=42)
    a = p.parse_args()
    print(synthesize(a.text_file.read_text(encoding="utf-8"), a.output,
                     description=a.description, seed=a.seed))
