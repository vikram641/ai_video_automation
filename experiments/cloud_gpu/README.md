# Experimental cloud pipeline
Not production-ready. No paid inference fallback.
Run from repository root. Install and verify isolated environments using setup_env.sh.
Set CLOUD_GPU_PYTHON_PREPARE, CLOUD_GPU_PYTHON_REPAIR_IMAGES, CLOUD_GPU_PYTHON_ANIMATE, CLOUD_GPU_PYTHON_REPAIR_MOTION, CLOUD_GPU_PYTHON_REVIEW_IMAGES, CLOUD_GPU_PYTHON_REVIEW_MOTION and CLOUD_GPU_PYTHON_VOICE to the corresponding absolute Python executables.
Use example_job.json as a minimal manifest.
Run python -m experiments.cloud_gpu.controller experiments/cloud_gpu/example_job.json output --seconds 7200.
Persist output and usage ledger between sessions. Do not store tokens in the repository.
Wan2GP is a standalone optional adapter requiring validated model settings; not yet selected by the controller.
GPU inference, dependencies and Kaggle dispatch remain unverified. Do not merge into main until tested.
