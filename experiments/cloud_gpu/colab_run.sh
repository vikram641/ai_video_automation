#!/usr/bin/env bash
set -euo pipefail
ROOT="${CLOUD_GPU_ENV_ROOT:-/content/cloud-envs}"
export CLOUD_GPU_WAN2GP_ROOT="${CLOUD_GPU_WAN2GP_ROOT:-/content/Wan2GP}"
export CLOUD_GPU_WAN2GP_PYTHON="${CLOUD_GPU_WAN2GP_PYTHON:-/content/wan2gp311-env/bin/python}"
export CLOUD_GPU_PYTHON_PREPARE="$ROOT/prepare/bin/python"
export CLOUD_GPU_PYTHON_REPAIR_IMAGES="$ROOT/prepare/bin/python"
export CLOUD_GPU_PYTHON_REVIEW_IMAGES="$ROOT/vision/bin/python"
export CLOUD_GPU_PYTHON_REVIEW_MOTION="$ROOT/vision/bin/python"
export CLOUD_GPU_PYTHON_VOICE="$ROOT/voice/bin/python"
export CLOUD_GPU_PYTHON_ANIMATE="$ROOT/prepare/bin/python"
export CLOUD_GPU_PYTHON_REPAIR_MOTION="$ROOT/prepare/bin/python"
export CLOUD_GPU_PYTHON_ASSEMBLE="$ROOT/prepare/bin/python"
for exe in "$CLOUD_GPU_PYTHON_PREPARE" "$CLOUD_GPU_PYTHON_REVIEW_IMAGES" "$CLOUD_GPU_PYTHON_VOICE" "$CLOUD_GPU_WAN2GP_PYTHON"; do
  test -x "$exe" || { echo "Missing runtime: $exe" >&2; exit 1; }
done
test -f "$CLOUD_GPU_WAN2GP_ROOT/wgp.py"
exec "$ROOT/prepare/bin/python" -m experiments.cloud_gpu.run "$@"
