"""Reference asset integrity and explicit human approval."""
import hashlib
from pathlib import Path
import json

def digest(path):
    with Path(path).open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()

def verified_reference(path, manifest):
    path = Path(path)
    record = json.loads(Path(manifest).read_text(encoding="utf-8"))
    if record.get("approved") is not True or record.get("sha256") != digest(path):
        raise ValueError("Reference missing approval or changed after review")
    from PIL import Image
    with Image.open(path) as im:
        im.verify()
    return path
