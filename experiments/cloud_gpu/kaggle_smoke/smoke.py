import subprocess,sys,os
from pathlib import Path
root=Path("/kaggle/working")
repo=root/"source"
subprocess.run(["git","clone","--depth","1","--branch","feature/cloud-gpu-pipeline","https://github.com/vikram641/ai_video_automation.git",str(repo)],check=True,timeout=180)
env=os.environ.copy()
env["CLOUD_GPU_ENV_ROOT"]="/tmp/cloud-envs"
subprocess.run(["bash","experiments/cloud_gpu/setup_env.sh","video"],cwd=repo,env=env,check=True,timeout=600)
subprocess.run(["/tmp/cloud-envs/video/bin/python","-c","from experiments.cloud_gpu.video import generate; generate('Cinematic stylized 3D satellite with blue solar panels orbiting Earth, crisp lighting, slow camera motion', '/kaggle/working/smoke.mp4', frames=49, steps=10)"],cwd=repo,check=True,timeout=2400)
