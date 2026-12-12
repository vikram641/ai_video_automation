#!/usr/bin/env bash
set -euo pipefail
ROOT="${CLOUD_GPU_ENV_ROOT:-/content/cloud-envs}"
mkdir -p "$ROOT"
command -v uv >/dev/null || python -m pip install uv
command -v ffmpeg >/dev/null
uv python install 3.11
setup() {
  local name="$1"; shift
  if [ ! -x "$ROOT/$name/bin/python" ]; then
    uv venv --python 3.11 "$ROOT/$name"
  fi
  uv pip install --python "$ROOT/$name/bin/python" "$@"
}
setup prepare torch==2.10.0 torchvision==0.25.0 --index-url https://download.pytorch.org/whl/cu130
setup prepare diffusers==0.35.2 transformers==4.57.1 accelerate==1.11.0 huggingface-hub==0.36.0 safetensors openai-whisper pillow soundfile numpy
setup vision torch==2.10.0 torchvision==0.25.0 --index-url https://download.pytorch.org/whl/cu130
setup vision transformers==4.57.1 accelerate==1.11.0 pillow
setup voice torch==2.10.0 torchaudio==2.10.0 --index-url https://download.pytorch.org/whl/cu130
setup voice 'voxcpm>=2.0.3,<3' soundfile numpy
for env in prepare vision voice; do
  uv pip check --python "$ROOT/$env/bin/python"
  "$ROOT/$env/bin/python" -c 'import torch; assert torch.cuda.is_available()'
done
echo "Dependency setup complete. Model execution still requires validation."
