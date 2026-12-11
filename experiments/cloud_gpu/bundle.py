"""Convert a validated cloud manifest into a portable Kaggle job bundle."""
import argparse
import json
from pathlib import Path
import shutil
from .references import digest, verified_reference

def bundle(manifest, destination):
    source=Path(manifest).resolve()
    dest=Path(destination).resolve()
    dest.mkdir(parents=True,exist_ok=False)
    job=json.loads(source.read_text())
    for row in job["scenes"]:
        scene=row["scene"]
        if scene.get("character_reference"):
            ref=Path(scene["character_reference"]).resolve()
            approval=ref.with_suffix(".approval.json")
            verified_reference(ref,approval)
            target=dest/(digest(ref)+ref.suffix)
            shutil.copyfile(ref,target)
            shutil.copyfile(approval,target.with_suffix(".approval.json"))
            scene["character_reference"]=str(target.name)
    (dest/"job.json").write_text(json.dumps(job,ensure_ascii=False,indent=2))
    return dest

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("manifest")
    p.add_argument("destination")
    a=p.parse_args()
    print(bundle(a.manifest,a.destination))
