"""Bounded offline batch orchestration with a shared wall-clock deadline."""
import argparse
import json
import subprocess
import sys
import time
import os
from pathlib import Path
from .references import digest

def run(manifest, work, seconds=7200):
    manifest, work = Path(manifest).resolve(), Path(work).resolve()
    ledger_path = os.environ.get("CLOUD_GPU_USAGE_LEDGER")
    if ledger_path:
        from .usage import UsageLedger
        UsageLedger(ledger_path, int(os.environ["CLOUD_GPU_WEEKLY_SECONDS"])).reserve(seconds)
    deadline = time.monotonic() + seconds
    job = json.loads(manifest.read_text(encoding="utf-8"))
    def stage(name):
        remaining = deadline-time.monotonic()
        if remaining <= 0:
            raise TimeoutError("Session budget exhausted")
        key = "CLOUD_GPU_PYTHON_" + name.upper().replace("-", "_")
        interpreter = os.environ.get(key, sys.executable)
        import signal
        proc = subprocess.Popen([interpreter,"-m","experiments.cloud_gpu.batch",name,str(manifest),str(work)], start_new_session=True)
        try:
            return proc.wait(timeout=remaining)
        except BaseException:
            if proc.poll() is None:
                os.killpg(proc.pid, signal.SIGKILL)
                proc.wait()
            raise
    def required(name):
        if stage(name):
            raise RuntimeError("Stage failed: "+name)
    def explicit_rejections(motion=False):
        rejected = False
        for i in range(len(job["scenes"])):
            if not motion and job.get("motion_engine") == "wangp" and job["scenes"][i].get("mode") == "motion" and not job["scenes"][i]["scene"].get("character_reference"):
                continue
            if motion and job["scenes"][i].get("mode","still") != "motion":
                continue
            asset = work/f"scene_{i:03d}.png"
            if motion:
                asset = asset.with_suffix(".mp4")
            approval = asset.with_suffix(".video.approval.json" if motion else ".approval.json")
            if not approval.is_file() or not asset.is_file():
                return False
            record = json.loads(approval.read_text())
            if record.get("sha256") != digest(asset) or type(record.get("approved")) is not bool:
                return False
            rejected |= not record["approved"]
        return rejected
    required("prepare")
    for attempt in range(3):
        if all(job.get("motion_engine") == "wangp" and row.get("mode") == "motion" and not row["scene"].get("character_reference") for row in job["scenes"]):
            break
        if stage("review-images") == 0:
            break
        if attempt == 2 or not explicit_rejections():
            raise RuntimeError("Image review failed or repair budget exhausted")
        required("repair-images")
    if any(row.get("mode","still") == "motion" for row in job["scenes"]):
        required("animate")
        for attempt in range(3):
            if stage("review-motion") == 0:
                break
            if attempt == 2 or not explicit_rejections(motion=True):
                raise RuntimeError("Motion review failed or repair budget exhausted")
            required("repair-motion")
    required("assemble")
    return work/"final.mp4"

if __name__ == "__main__":
    p=argparse.ArgumentParser()
    p.add_argument("manifest")
    p.add_argument("work")
    p.add_argument("--seconds",type=int,default=7200)
    a=p.parse_args()
    if not 1 <= a.seconds <= 43200:
        p.error("Invalid session budget")
    print(run(a.manifest,a.work,a.seconds))
