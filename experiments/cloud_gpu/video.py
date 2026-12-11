"""Local Wan 2.2 text-to-video adapter."""
from pathlib import Path
import os
import tempfile

def generate(prompt, output, *, seed=42, frames=121, steps=25):
    if not prompt.strip() or frames < 5 or frames > 121 or (frames-1)%4:
        raise ValueError("Invalid prompt or frame count")
    import torch
    from diffusers import WanPipeline, AutoencoderKLWan
    from diffusers.utils import export_to_video
    if not torch.cuda.is_available():
        raise RuntimeError("GPU unavailable; no paid fallback")
    model = "Wan-AI/Wan2.2-TI2V-5B-Diffusers"
    vae = AutoencoderKLWan.from_pretrained(model, subfolder="vae", torch_dtype=torch.float32)
    pipe = WanPipeline.from_pretrained(model, vae=vae, torch_dtype=torch.float16, low_cpu_mem_usage=True)
    pipe.enable_sequential_cpu_offload()
    pipe.vae.disable_tiling()
    output = Path(output)
    output.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(suffix=".mp4", dir=output.parent)
    os.close(fd)
    try:
        images = pipe(prompt=prompt, height=832, width=480, num_frames=frames,
                      num_inference_steps=steps, guidance_scale=5.0,
                      generator=torch.Generator(device="cpu").manual_seed(seed)).frames[0]
        export_to_video(images, tmp, fps=24)
        import subprocess
        subprocess.run(["ffmpeg","-v","error","-xerror","-i",tmp,"-f","null","-"], check=True, timeout=120)
        os.replace(tmp, output)
        return output
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)
        del pipe, vae
        torch.cuda.empty_cache()
