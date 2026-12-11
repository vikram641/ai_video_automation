"""Assemble approved still scenes and narration without a hosted service."""
from pathlib import Path
import subprocess
import tempfile
import os
from .references import verified_reference, digest
import json

def approved_clip(path, approval):
    record = json.loads(Path(approval).read_text(encoding='utf-8'))
    if record.get('approved') is not True or record.get('sha256') != digest(path):
        raise ValueError('Video clip not approved or changed')
    subprocess.run(['ffmpeg','-v','error','-xerror','-i',str(path),'-map','0:v:0','-f','null','-'],check=True,timeout=180)
    return path

def assemble(scenes, narration, output):
    if not scenes:
        raise ValueError("No approved scenes")
    output = Path(output).resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as folder:
        root = Path(folder)
        clips = []
        for i, scene in enumerate(scenes):
            if scene.get("video"):
                source = approved_clip(scene["video"], scene["approval"])
                input_args = ["-i",str(source)]
            else:
                source = verified_reference(scene["image"], scene["approval"])
                input_args = ["-loop","1","-i",str(source)]
            seconds = float(scene["seconds"])
            if not 0 < seconds <= 30:
                raise ValueError("Invalid scene duration")
            clip = root / f"scene_{i:03d}.mp4"
            subprocess.run(["ffmpeg","-v","error","-y",*input_args,
                            "-t",str(seconds),"-vf","scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2,setsar=1,tpad=stop_mode=clone:stop_duration=30",
                            "-an","-r","24","-c:v","libx264","-pix_fmt","yuv420p",str(clip)],check=True,timeout=180)
            clips.append(clip)
        listing = root / "concat.txt"
        listing.write_text("".join("file "+p.name+"\n" for p in clips),encoding="utf-8")
        temp = root / "final.mp4"
        subprocess.run(["ffmpeg","-v","error","-y","-f","concat","-safe","1","-i",str(listing),
                        "-i",str(Path(narration).resolve()),"-map","0:v","-map","1:a","-c:v","copy","-c:a","aac",
                        "-af","apad","-shortest",str(temp)],check=True,timeout=180)
        subprocess.run(["ffmpeg","-v","error","-xerror","-i",str(temp),"-f","null","-"],check=True,timeout=180)
        os.replace(temp,output)
    return output
