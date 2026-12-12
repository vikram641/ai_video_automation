"""Route scene motion through explicitly selected local engines."""
def generate_scene(job, row, prompts, clip, image, approval, *, seed):
    engine = job.get("motion_engine", "diffusers")
    if engine == "wangp":
        if row["scene"].get("character_reference"):
            raise ValueError("WanGP reference-conditioned generation is not yet validated")
        from .wan2gp import text_to_video
        return text_to_video(prompts["image_prompt"] + ", " + prompts["motion_prompt"],
                             clip, seed=seed, seconds=float(row["seconds"]))
    if engine == "diffusers":
        from .video import generate
        return generate(prompts["motion_prompt"], clip, reference=image,
                        approval=approval, seed=seed)
    raise ValueError("Unknown motion engine: " + str(engine))
