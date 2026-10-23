"""Google Flow project ka zip (images + clips) ek command mein story mein daalo.

    .venv/bin/python tools/import_zip.py ~/Downloads/flow_project.zip
    .venv/bin/python tools/import_zip.py ~/Downloads/flow_project.zip --replace   # same number par nayi file purani ki jagah

- Zip safe tarike se kholta hai, images aur videos alag karta hai, duplicates (content se) hatata hai
- Har file ka number: naam mein "img 07"/"clip 07"/"07" → wahi; warna saare naam EK Gemini call mein; phir bhi
  pakka na ho to Gemini file dekh ke pehchanta hai
- Media private GitHub Release mein (Telegram par spam nahi); Telegram par sirf ek summary + missing prompts
- Asli (non-sandbox) state ho to git pull/commit/push
"""
import hashlib
import os
import re
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from pipeline import clippack, dedupe, imagepack, storage  # noqa: E402
from pipeline.config import WORK_DIR  # noqa: E402
from pipeline.state import Story, load_global  # noqa: E402

IMG_EXT = {".png", ".jpg", ".jpeg", ".webp"}
VID_EXT = {".mp4", ".mov", ".m4v", ".webm"}
SANDBOX = bool(os.environ.get("PIPELINE_SANDBOX"))


def number_from_name(name: str) -> int | None:
    stem = Path(name).stem.lower().strip()
    m = re.search(r"(?:clip|img)[\s_\-]*0*(\d{1,3})(?!\d)", stem) or re.fullmatch(r"0*(\d{1,3})", stem)
    return int(m.group(1)) if m else None


def sha(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def safe_extract(zip_path: Path, dest: Path) -> list[Path]:
    if dest.exists():
        shutil.rmtree(dest)
    dest.mkdir(parents=True)
    out = []
    with zipfile.ZipFile(zip_path) as z:
        for info in z.infolist():
            name = Path(info.filename)
            if info.is_dir() or name.name.startswith(".") or "__MACOSX" in name.parts:
                continue
            if name.is_absolute() or ".." in name.parts:  # zip-slip se bachao
                continue
            if name.suffix.lower() not in IMG_EXT | VID_EXT:
                continue
            target = dest / f"{len(out):03d}_{name.name}"
            with z.open(info) as src, open(target, "wb") as dst:
                shutil.copyfileobj(src, dst)
            out.append(target)
    return out


def git(*args: str) -> None:
    subprocess.run(["git", *args], cwd=ROOT, check=True)


def assign(kind: str, s: Story, files: list[Path], hashes: dict, replace: bool) -> list[str]:
    """kind = 'img' | 'clip'. Returns report lines."""
    mod = imagepack if kind == "img" else clippack
    received = (s.state["image_pack"] if kind == "img" else s.state["clip_pack"])["received"]
    named = {p: number_from_name(p.name.split("_", 1)[1]) for p in files}
    unnamed = [p for p, n in named.items() if n is None]
    if kind == "clip":  # clips: saari EK Gemini call mein dekh ke one-to-one (naam par bharosa nahi)
        hints = clippack.assign_batch(s, [(p.name, p) for p in unnamed]) if len(unnamed) > 1 else {}
    else:
        hints = mod.identify_names(s, [(p.name, p.name.split("_", 1)[1]) for p in unnamed]) if unnamed else {}
    report, tag = [], storage.release_tag(s.id)
    for path in files:
        short = path.name.split("_", 1)[1]
        num, how = named[path], "naam"
        hint = hints.get(path.name)
        if num is None and hint and hint[1] >= 0.5 and str(hint[0]) not in received:
            num, how = hint[0], f"AI {hint[1]:.0%}"
        if num is None:
            num, conf = mod.identify(s, path)
            how = f"AI {conf:.0%}"
            if num is None or conf < 0.45:
                report.append(f"🤔 {short[:45]} — pehchaan nahi paya (naam mein '{kind} NN' likh ke dobara chalao)")
                continue
        if str(num) in received and not replace:
            report.append(f"⚠️ {short[:45]} — {kind.upper()} {num:02d} pehle se hai, skip (--replace se badlo)")
            continue
        ref = storage.put(path, tag, f"{kind}_{num:02d}{path.suffix.lower()}")
        label = mod.receive(s, num, ref) if kind == "img" else clippack.receive(s, num, ref)
        if not label:
            report.append(f"❌ {short[:45]} — {kind.upper()} {num} is story mein nahi")
            continue
        hashes[sha(path)] = f"{kind}:{num}"
        if kind == "clip":
            s.state["clip_pack"].setdefault("sigs", {})[str(num)] = dedupe.signature(path)
        s.save()
        report.append(f"✅ {short[:45]} → {kind.upper()} {num:02d} {label} ({how})")
    return report


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        sys.exit(__doc__)
    zip_path = Path(args[0]).expanduser()
    replace = "--replace" in sys.argv
    if not SANDBOX:
        git("pull", "-q", "--rebase")
    g = load_global()
    s = max((Story(sid) for sid in g["stories"]), key=lambda x: x.start, default=None)
    if not s or s.state.get("image_pack") is None:
        sys.exit("❌ Koi Image Pack wali story nahi mili.")
    s.state.setdefault("clip_pack", {"received": {}})
    hashes = s.state.setdefault("media_hashes", {})

    files = safe_extract(zip_path, WORK_DIR / "import" / zip_path.stem)
    print(f"Story: {s.data['title']} | {len(files)} media files in zip")
    unique, report = {}, []
    seen_sigs = dict(s.state["clip_pack"].get("sigs", {}))
    for p in files:  # duplicates: byte-same, ya same video re-encode/rename (frame fingerprint)
        d = sha(p)
        if d in hashes:
            report.append(f"⏭ {p.name.split('_', 1)[1][:45]} — pehle se import ({hashes[d]}), skip")
            continue
        if d in unique:
            report.append(f"⏭ {p.name.split('_', 1)[1][:45]} — duplicate, skip")
            continue
        if p.suffix.lower() in VID_EXT:
            sg = dedupe.signature(p)
            dup = dedupe.find_duplicate(sg, seen_sigs)
            if dup:
                report.append(f"⏭ {p.name.split('_', 1)[1][:45]} — same video (frames) {dup}, skip")
                continue
            seen_sigs[f"zip:{p.name}"] = sg
        unique[d] = p
    imgs = [p for p in unique.values() if p.suffix.lower() in IMG_EXT]
    vids = [p for p in unique.values() if p.suffix.lower() in VID_EXT]
    print(f"unique: {len(imgs)} images, {len(vids)} clips\n")
    report += assign("img", s, imgs, hashes, replace)
    report += assign("clip", s, vids, hashes, replace)
    for line in report:
        print(line)

    # same summary + missing-clip prompts as a bulk Telegram upload
    from pipeline.tick import _send_bulk_summary
    _send_bulk_summary(g, report)
    pack = s.state["image_pack"]
    print(f"\nImages: {len(pack['received'])}/{len(pack['items'])} | "
          f"Clips: {len(s.state['clip_pack']['received'])}/{sum(i['kind'] == 'scene' for i in pack['items'])}")

    if not SANDBOX:
        git("add", "stories")
        subprocess.run(["git", "-c", "user.name=vikram641", "-c", "user.email=tech.claude@gomechanic.in", "commit", "-q",
                        "-m", f"state: import {zip_path.name}"], cwd=ROOT)
        git("push", "-q")
        print("✅ State GitHub par push ho gayi.")


if __name__ == "__main__":
    main()
