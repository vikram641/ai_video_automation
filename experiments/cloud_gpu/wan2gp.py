"""Optional Wan2GP headless adapter using externally validated settings."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

def generate(settings, output, *, timeout=3600):
    root = Path(os.environ["CLOUD_GPU_WAN2GP_ROOT"]).resolve()
    python = Path(os.environ.get("CLOUD_GPU_WAN2GP_PYTHON",str(root/"venv/bin/python"))).resolve()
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
        cmd = [str(python),str(script),"--process",str(config)]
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
