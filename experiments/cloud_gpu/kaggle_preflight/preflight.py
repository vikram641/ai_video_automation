import subprocess
import json
from pathlib import Path
import sys
import torch
report={"python":sys.version,"cuda":torch.cuda.is_available(),"devices":[torch.cuda.get_device_name(i) for i in range(torch.cuda.device_count())]}
Path("/kaggle/working/preflight.json").write_text(json.dumps(report))
print(report)
if not report["cuda"]:
    raise RuntimeError("GPU unavailable")
subprocess.run(["ffmpeg","-version"],check=True)
