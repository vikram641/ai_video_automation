#!/usr/bin/env bash
# Experimental isolated environments. Run from repository root.
set -euo pipefail
ROOT="${CLOUD_GPU_ENV_ROOT:-/kaggle/working/cloud-envs}"
PY="${CLOUD_GPU_BASE_PYTHON:-python3}"
VOICE_PY="${CLOUD_GPU_VOICE_PYTHON:-python3.12}"
mkdir -p "$ROOT"
setup() {
  local name="$1" interpreter="$2"
  shift 2
  "$interpreter" -m venv --system-site-packages "$ROOT/$name"
  "$ROOT/$name/bin/python" -m pip install "$@"
}
case "${1:-}" in
  video) setup video "$PY" "diffusers==0.35.2" "transformers==4.57.1" "huggingface-hub==0.36.0" "accelerate==1.11.0" safetensors imageio imageio-ffmpeg ftfy pillow ;;
  vision) setup vision "$PY" "transformers==4.57.1" "accelerate==1.11.0" pillow ;;
  voice) "$VOICE_PY" -c 'import sys; assert (3,10) <= sys.version_info[:2] < (3,13)'
         setup voice "$VOICE_PY" "voxcpm>=2.0.3,<3" soundfile numpy ;;
  prepare) setup prepare "$PY" "diffusers==0.35.2" "transformers==4.57.1" "accelerate==1.11.0" openai-whisper pillow soundfile numpy ;;
  *) echo "Usage: bash experiments/cloud_gpu/setup_env.sh {video|vision|voice|prepare}" >&2; exit 2 ;;
esac
echo "Environment installed; runtime smoke test still required."
