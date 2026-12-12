#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
git pull --ff-only origin feature/cloud-gpu-pipeline
nvidia-smi
python -m compileall -q experiments/cloud_gpu
python -m unittest experiments.cloud_gpu.test_contracts experiments.cloud_gpu.test_visual_qa -v
if [ "${1:-}" = "--gpu" ]; then
  shift
  bash experiments/cloud_gpu/colab_run.sh "$@"
else
  echo "Regression tests complete. GPU integration not run; use --gpu with topic, facts and output arguments."
fi
