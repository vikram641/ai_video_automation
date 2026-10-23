"""Quality gate on real (tiny, generated) videos: duplicate clips, video/audio length mismatch and a long freeze must
be caught; a clean reel must pass.

    .venv/bin/python -m tests.test_qa
"""
import subprocess
import tempfile
from pathlib import Path

from pipeline import qa

T = Path(tempfile.mkdtemp())


def make(name: str, src: str, seconds: float, audio_seconds: float | None = None, freeze_at: float | None = None) -> Path:
    out = T / name
    vf = []
    if freeze_at is not None:  # hold one frame from freeze_at to the end
        vf = ["-vf", f"trim=0:{freeze_at},setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration={seconds - freeze_at}"]
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", f"{src}=size=270x480:rate=30:duration={seconds}",
           "-f", "lavfi", "-i", f"sine=frequency=440:duration={audio_seconds or seconds}", *vf,
           "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-t", str(max(seconds, audio_seconds or 0)), str(out)]
    subprocess.run(cmd, check=True)
    return out


a = make("a.mp4", "testsrc2", 4)
b = make("b.mp4", "smptebars", 4)
a_copy = make("a_copy.mp4", "testsrc2", 4)  # same content, separate file (like a re-sent clip)
clean = make("clean.mp4", "testsrc2", 6)
short_video = make("short.mp4", "testsrc2", 3, audio_seconds=6)
frozen = make("frozen.mp4", "testsrc2", 6, freeze_at=2)

assert qa.check(clean, {1: a, 2: b}, [1, 2]) == [], qa.check(clean, {1: a, 2: b}, [1, 2])
p = qa.check(clean, {1: a, 2: a_copy}, [1, 2])
assert any("duplicate" in x for x in p), p
p = qa.check(clean, {1: a}, [1, 2], registered={1})
assert any("missing" in x for x in p), p
p = qa.check(short_video, {1: a, 2: b}, [1, 2])
assert any("length alag" in x for x in p), p
p = qa.check(frozen, {1: a, 2: b}, [1, 2])
assert any("ruk rahi" in x for x in p), p
print("✅ QA test passed — duplicate, missing, length mismatch and freeze all caught; clean reel passes")
