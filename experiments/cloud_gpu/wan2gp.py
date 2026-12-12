"""Optional Wan2GP headless adapter using externally validated settings."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

def generate(settings, output, *, timeout=3600):
    root = Path(os.environ["CLOUD_GPU_WAN2GP_ROOT"]).resolve()
    python = Path(os.environ.get("CLOUD_GPU_WAN2GP_PYTHON",str(root/"venv/bin/python"))).absolute()
    script = root/"wgp.py"
    if not script.is_file() or not python.is_file():
        raise RuntimeError("Wan2GP installation unavailable")
    if not isinstance(settings,dict) or not settings:
        raise ValueError("Explicit Wan2GP settings required")
    output = Path(output).resolve()
    output.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as folder:
        work = Path(folder)
        config = work/"settings.json"
        config.write_text(json.dumps(settings),encoding="utf-8")
        out = work/"clips"
        out.mkdir()
        cmd = [str(python),str(script),"--process",str(config),"--fp16","--attention","sdpa","--max-ram","9","--perc-reserved-mem-max","0.3"]
        subprocess.run(cmd+["--dry-run"],cwd=root,check=True,timeout=120)
        subprocess.run(cmd+["--output-dir",str(out)],cwd=root,check=True,timeout=timeout)
        clips = list(out.rglob("*.mp4"))
        if len(clips)!=1:
            raise RuntimeError("Expected exactly one Wan2GP output clip")
        subprocess.run(["ffmpeg","-v","error","-xerror","-i",str(clips[0]),"-map","0:v:0","-f","null","-"],check=True,timeout=180)
        temp = work/"verified.mp4"
        shutil.copyfile(clips[0],temp)
        os.replace(temp,output)
    return output


def text_to_video(prompt, output, *, seed=42, seconds=5, steps=25):
    if not isinstance(prompt, str) or not prompt.strip():
        raise ValueError("Missing video prompt")
    if not 0 < seconds <= 5:
        raise ValueError("Scene duration must be between zero and five seconds")
    import math
    frames = min(121, 4 * math.ceil(seconds * 24 / 4) + 1)
    return generate({"model_type":"ti2v_2_2","prompt":prompt,
        "negative_prompt":"blurry, distorted geometry, flickering, unrelated objects, watermark",
        "resolution":"480x832","video_length":frames,"num_inference_steps":steps,
        "guidance_scale":5,"flow_shift":5,"seed":seed}, output)
