"""Deterministic cinematic prompt builder for offline generation."""
from dataclasses import dataclass

CAMERAS = {
    "wide": "wide establishing shot, 24mm lens",
    "medium": "medium shot, 50mm lens",
    "close": "close-up, 85mm lens",
    "low": "low angle, 35mm lens",
    "overhead": "overhead establishing shot, 24mm lens",
}
MOVEMENTS = {"static": "locked camera", "tracking": "smooth tracking shot",
             "push": "slow camera push-in", "pull": "slow camera pull-back"}

@dataclass(frozen=True)
class Scene:
    subject: str
    environment: str
    action: str
    camera: str = "medium"
    movement: str = "static"
    lighting: str = "soft cinematic lighting"
    character_reference: str = ""

def build_prompts(scene: Scene):
    if not all(isinstance(v, str) and v.strip() for v in
               (scene.subject, scene.environment, scene.action, scene.lighting)):
        raise ValueError("Scene requires subject, environment, action and lighting")
    if scene.camera not in CAMERAS or scene.movement not in MOVEMENTS:
        raise ValueError("Unsupported camera or movement")
    image = ", ".join((scene.subject, scene.environment, scene.action,
                       CAMERAS[scene.camera], scene.lighting,
                       "stylized 3D animation, crisp outlines, vertical 9:16 composition"))
    return {"image_prompt": image,
            "motion_prompt": scene.action + ", " + MOVEMENTS[scene.movement] +
            ", preserve subject identity and environment",
            "negative_prompt": "blur, flicker, distorted anatomy, extra limbs, watermark",
            "character_reference": scene.character_reference}
