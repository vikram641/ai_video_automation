"""Run manually inside a free Kaggle GPU notebook. No network or paid API calls."""
import json
import shutil
import subprocess
import sys

def run(args):
    try:
        p = subprocess.run(args, capture_output=True, text=True, timeout=30)
        return {"exit": p.returncode, "stdout": p.stdout.strip(), "stderr": p.stderr.strip()}
    except (OSError, subprocess.TimeoutExpired) as e:
        return {"error": str(e)}

def main():
    report = {"python": sys.version, "disk_free_gib": round(shutil.disk_usage(".").free / 2**30, 2),
              "gpu": run(["nvidia-smi", "--query-gpu=name,memory.total,driver_version", "--format=csv"]),
              "ffmpeg": run(["ffmpeg", "-hide_banner", "-encoders"])}
    try:
        import torch
        report["torch"] = {"version": torch.__version__, "cuda": torch.cuda.is_available(),
                           "devices": torch.cuda.device_count()}
    except ImportError:
        report["torch"] = {"installed": False}
    print(json.dumps(report, indent=2))
    return 0 if report.get("torch", {}).get("cuda") else 1

if __name__ == "__main__":
    sys.exit(main())
