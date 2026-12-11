"""Run a portable cloud job from a Kaggle notebook; no paid fallback."""
import argparse
import os
from pathlib import Path
import shutil
from .controller import run

def execute(bundle, work, seconds):
    bundle, work = Path(bundle).resolve(), Path(work).resolve()
    if not (bundle/"job.json").is_file():
        raise ValueError("Missing job manifest")
    if shutil.which("ffmpeg") is None or shutil.which("ffprobe") is None:
        raise RuntimeError("FFmpeg tools unavailable")
    work.mkdir(parents=True,exist_ok=True)
    os.environ.setdefault("CLOUD_GPU_USAGE_LEDGER",str(work.parent/"gpu_usage.json"))
    if "CLOUD_GPU_WEEKLY_SECONDS" not in os.environ:
        raise RuntimeError("Configure budget according to available Kaggle quota")
    repo_root = str(Path(__file__).resolve().parents[2])
    previous_pythonpath = os.environ.get('PYTHONPATH')
    os.environ['PYTHONPATH'] = repo_root + (os.pathsep + previous_pythonpath if previous_pythonpath else '')
    previous=Path.cwd()
    try:
        os.chdir(bundle)
        return run(bundle/"job.json",work,seconds)
    finally:
        os.chdir(previous)
        if previous_pythonpath is None:
            os.environ.pop('PYTHONPATH', None)
        else:
            os.environ['PYTHONPATH'] = previous_pythonpath

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("bundle")
    p.add_argument("work")
    p.add_argument("--seconds",type=int,default=7200)
    a=p.parse_args()
    print(execute(a.bundle,a.work,a.seconds))
