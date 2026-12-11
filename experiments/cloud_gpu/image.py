"""Experimental local text-to-image adapter. No hosted inference fallback."""
import argparse
import os
from pathlib import Path
import tempfile

MODELS = {
    "sdxl": ("stabilityai/stable-diffusion-xl-base-1.0", 30),
    "z-image": ("Tongyi-MAI/Z-Image-Turbo", 9),
}

def generate(prompt, output, *, engine="sdxl", seed=42, width=576, height=1024, negative_prompt="", reference=None):
    if engine not in MODELS:
        raise ValueError("Unknown image engine")
    if not prompt.strip():
        raise ValueError("Empty image prompt")
    if any(v < 256 or v > 1024 or v % 16 for v in (width, height)):
        raise ValueError("Dimensions must be multiples of 16 between 256 and 1024")
    if reference and engine != "sdxl":
        raise ValueError("Reference conditioning currently requires SDXL")
    import torch
    from PIL import Image
    if not torch.cuda.is_available():
        raise RuntimeError("GPU unavailable; pause instead of using a paid provider")
    model_id, steps = MODELS[engine]
    if engine == "sdxl":
        from diffusers import StableDiffusionXLPipeline
        pipe = StableDiffusionXLPipeline.from_pretrained(model_id, torch_dtype=torch.float16,
                                                         variant="fp16", use_safetensors=True)
        extra = {"negative_prompt": negative_prompt, "guidance_scale": 5.0}
    else:
        from diffusers import ZImagePipeline
        pipe = ZImagePipeline.from_pretrained(model_id, torch_dtype=torch.float16,
                                              low_cpu_mem_usage=True)
        extra = {"guidance_scale": 0.0}
    if reference:
        from .references import verified_reference
        ref = Path(reference)
        with Image.open(verified_reference(ref, ref.with_suffix(".approval.json"))) as im:
            extra["ip_adapter_image"] = im.convert("RGB")
        pipe.load_ip_adapter("h94/IP-Adapter", subfolder="sdxl_models", weight_name="ip-adapter_sdxl.bin")
        pipe.set_ip_adapter_scale(0.65)
    pipe.enable_model_cpu_offload()
    try:
        image = pipe(prompt=prompt, width=width, height=height,
                     num_inference_steps=steps,
                     generator=torch.Generator(device="cpu").manual_seed(seed),
                     **extra).images[0]
        if not isinstance(image, Image.Image) or image.size != (width, height):
            raise RuntimeError("Invalid image output")
        if all(lo == hi for lo, hi in image.convert("RGB").getextrema()):
            raise RuntimeError("Blank image output")
        output = Path(output)
        output.parent.mkdir(parents=True, exist_ok=True)
        fd, temp = tempfile.mkstemp(suffix=".png", dir=output.parent)
        os.close(fd)
        try:
            image.save(temp, format="PNG")
            with Image.open(temp) as check:
                check.verify()
            os.replace(temp, output)
        finally:
            if os.path.exists(temp):
                os.unlink(temp)
        return output
    finally:
        del pipe
        torch.cuda.empty_cache()

if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("prompt")
    p.add_argument("output", type=Path)
    p.add_argument("--engine", choices=MODELS, default="sdxl")
    p.add_argument("--seed", type=int, default=42)
    p.add_argument("--negative-prompt", default="")
    a = p.parse_args()
    print(generate(a.prompt, a.output, engine=a.engine, seed=a.seed,
                   negative_prompt=a.negative_prompt))
