"""Offline image and motion batch runner; explicit visual approval required."""
import argparse
import json
from pathlib import Path
from .cinema import Scene, build_prompts
from .policy import Budget
from .references import digest, verified_reference

def run(manifest, work, stage):
    from . import image, voice, assemble
    job = json.loads(Path(manifest).read_text(encoding="utf-8"))
    scenes = job["scenes"]
    if not isinstance(scenes, list) or not 1 <= len(scenes) <= 30:
        raise ValueError("Expected 1–30 scenes")
    narration = job["narration"]
    if not isinstance(narration, str) or not narration.strip():
        raise ValueError("Missing narration")
    work = Path(work)
    work.mkdir(parents=True, exist_ok=True)
    fingerprint = digest(manifest)
    marker = work / "job.sha256"
    if marker.exists() and marker.read_text().strip() != fingerprint:
        raise ValueError("Manifest changed; use a new work directory")
    marker.write_text(fingerprint)
    budget = Budget()
    if stage == "repair-motion":
        from .repair import repair_motion
        return repair_motion(manifest, work)
    if stage == "repair-images":
        from .repair import repair_images
        return repair_images(manifest, work)
    if stage in ("review-images", "review-motion"):
        from .local_reviewer import LocalReviewer
        from .visual_qa import review_asset
        reviewer = LocalReviewer()
        rejected = []
        for i, row in enumerate(scenes):
            budget.check()
            if stage == "review-images" and job.get("motion_engine") == "wangp" and row.get("mode") == "motion" and not row["scene"].get("character_reference"):
                continue
            if stage == "review-motion" and row.get("mode", "still") != "motion":
                continue
            image_path = work / f"scene_{i:03d}.png"
            if stage == "review-images":
                asset = image_path
                approval = asset.with_suffix(".approval.json")
            else:
                if not (job.get("motion_engine") == "wangp" and not row["scene"].get("character_reference")):
                    verified_reference(image_path, image_path.with_suffix(".approval.json"))
                asset = image_path.with_suffix(".mp4")
                approval = asset.with_suffix(".video.approval.json")
            if not asset.is_file():
                raise ValueError(f"Missing asset: {asset.name}")
            # Invalidate stale approval before a new review; errors must not approve.
            approval.unlink(missing_ok=True)
            expected = dict(row["scene"])
            reference = expected.get("character_reference")
            if reference:
                ref = Path(reference)
                verified_reference(ref, ref.with_suffix(".approval.json"))
                expected["_approved_reference"] = str(ref.resolve())
                expected["reference_sha256"] = digest(ref)
            report = review_asset(asset, approval, reviewer, expected=expected)
            if not report["approved"]:
                rejected.append(asset.name)
        if rejected:
            raise RuntimeError("Visual QA rejected: " + ", ".join(rejected))
        return
    rows = []
    for i, row in enumerate(scenes):
        budget.check()
        prompts = build_prompts(Scene(**row["scene"]))
        path = work / f"scene_{i:03d}.png"
        approval = path.with_suffix(".approval.json")
        direct = job.get("motion_engine") == "wangp" and row.get("mode") == "motion" and not row["scene"].get("character_reference")
        if stage == "prepare" and not direct and not path.exists():
            image.generate(prompts["image_prompt"], path, engine=job.get("engine","sdxl"),
                           seed=42+i, negative_prompt=prompts["negative_prompt"], reference=row["scene"].get("character_reference") or None)
        if direct:
            pass
        elif stage == "prepare":
            from PIL import Image
            with Image.open(path) as im:
                im.verify()
        else:
            verified_reference(path, approval)
        mode = row.get("mode", "still")
        if mode not in ("still", "motion"):
            raise ValueError("Unknown scene mode")
        seconds = float(row["seconds"])
        if not 0 < seconds <= 30:
            raise ValueError("Invalid scene duration")
        if mode == "motion" and seconds > 5:
            raise ValueError("Motion scenes currently support up to five seconds")
        if mode == "motion" and stage in ("animate", "assemble"):
            clip = path.with_suffix(".mp4")
            clip_approval = clip.with_suffix(".video.approval.json")
            if stage == "animate" and not clip.exists():
                from .motion import generate_scene
                generate_scene(job, row, prompts, clip, path, approval, seed=42+i)
            if stage == "assemble":
                assemble.approved_clip(clip, clip_approval)
            rows.append({"video":str(clip),"approval":str(clip_approval),"seconds":seconds})
        else:
            rows.append({"image":str(path),"approval":str(approval),"seconds":seconds})
    if stage == "animate":
        print("Review motion clips and create matching .video.approval.json files.")
        return
    audio = work / "narration.wav"
    if stage == "prepare":
        budget.check()
        if not audio.exists():
            engine = job.get("voice_engine", "kitten")
            if engine == "kitten":
                if job.get("language", "en") != "en":
                    raise ValueError("KittenTTS supports English only")
                voice.synthesize(narration, audio, voice=job.get("voice", "expr-voice-2-m"))
            elif engine == "voxcpm2":
                import os, sys, subprocess
                interpreter = os.environ.get("CLOUD_GPU_PYTHON_VOICE", sys.executable)
                text_path = work / "narration.txt"
                text_path.write_text(narration, encoding="utf-8")
                subprocess.run([interpreter, "-m", "experiments.cloud_gpu.voxvoice", str(text_path), str(audio), "--description", job.get("voice_description", "")], check=True)
            else:
                raise ValueError("Unsupported local voice engine")
        budget.check()
        from . import subtitles
        language = job.get("language", "en")
        if not (work / "subtitles.srt").is_file():
            words = subtitles.transcribe(audio, work / "words.json", model_name="base.en" if language == "en" else "base", language=language)
            subtitles.write_srt(words, work / "subtitles.srt")
        import wave
        with wave.open(str(audio)) as wav:
            if wav.getnframes()/wav.getframerate() > sum(float(row["seconds"]) for row in scenes):
                raise ValueError("Narration too long; stop before expensive video generation")
        print("Review each scene PNG; create matching approval JSON with approved=true and its SHA256.")
        return
    budget.check()
    if not audio.is_file():
        raise ValueError("Run prepare first")
    import wave
    with wave.open(str(audio)) as wav:
        duration = wav.getnframes()/wav.getframerate()
    total = sum(float(row["seconds"]) for row in rows)
    if duration > total:
        raise ValueError("Narration exceeds scene duration; adjust manifest and prepare in new directory")
    base = assemble.assemble(rows,audio,work/"base.mp4")
    from .subtitles import burn_srt
    return burn_srt(base, work/"subtitles.srt", work/"final.mp4")

if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("stage",choices=["prepare","review-images","repair-images","animate","review-motion","repair-motion","assemble"])
    p.add_argument("manifest")
    p.add_argument("work")
    a=p.parse_args()
    print(run(a.manifest,a.work,a.stage))
