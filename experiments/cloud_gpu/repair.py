"""Explicit bounded repair of rejected images, without bypassing visual QA."""
import json
from pathlib import Path
from .references import digest
from .cinema import Scene, build_prompts
from .policy import Budget

def repair_images(manifest, work, max_attempts=2):
    from .image import generate
    if not 1 <= max_attempts <= 3:
        raise ValueError("Invalid repair limit")
    work = Path(work)
    if (work/"job.sha256").read_text().strip() != digest(manifest):
        raise ValueError("Manifest mismatch")
    job = json.loads(Path(manifest).read_text(encoding="utf-8"))
    budget = Budget()
    repaired = []
    for i,row in enumerate(job["scenes"]):
        asset = work/f"scene_{i:03d}.png"
        approval = asset.with_suffix(".approval.json")
        if not approval.exists():
            continue
        report = json.loads(approval.read_text(encoding="utf-8"))
        if report.get("approved") is not False or report.get("sha256") != digest(asset):
            continue
        counter = asset.with_suffix(".repair.json")
        attempts = json.loads(counter.read_text()).get("attempts",0) if counter.exists() else 0
        if attempts >= max_attempts:
            continue
        budget.check()
        prompts = build_prompts(Scene(**row["scene"]))
        # Review output is untrusted: use fixed corrective instructions, not raw model text.
        prompt = prompts["image_prompt"] + ", clear recognizable subject, accurate shapes, uncluttered composition"
        counter.write_text(json.dumps({"attempts":attempts+1}))
        generate(prompt, asset, engine=job.get("engine","sdxl"), seed=42+i+100*(attempts+1),
                 negative_prompt=prompts["negative_prompt"], reference=row["scene"].get("character_reference") or None)
        approval.unlink(missing_ok=True)
        asset.with_suffix(".mp4").unlink(missing_ok=True)
        asset.with_suffix(".video.approval.json").unlink(missing_ok=True)
        repaired.append(asset.name)
    return repaired
