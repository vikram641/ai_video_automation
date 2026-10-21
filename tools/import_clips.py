"""Folder se saari clips ek saath Clip Pack mein daalo — duplicates hatao, har clip pehchano, story-wise lagao.

    .venv/bin/python tools/import_clips.py ~/Downloads/pokopeai_clips
    .venv/bin/python tools/import_clips.py ~/Downloads/pokopeai_clips --replace   # same CLIP ki nayi video purani ki jagah

Number kaise milta hai: file ke naam mein "clip 05" / "clip_05" / sirf "05" → wahi; warna Gemini video dekh ke.
Har clip Telegram par jaati hai (pipeline wahin se uthati hai). Asli (non-sandbox) state ho to git pull/push bhi.
"""
import hashlib
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from pipeline import clippack, telegram as tg  # noqa: E402
from pipeline.state import Story, load_global  # noqa: E402

VIDEO_EXT = {".mp4", ".mov", ".m4v", ".webm"}
SANDBOX = bool(os.environ.get("PIPELINE_SANDBOX"))


def number_from_name(name: str) -> int | None:
    stem = Path(name).stem.lower()
    m = re.search(r"clip[\s_\-]*0*(\d{1,3})", stem) or re.fullmatch(r"0*(\d{1,3})", stem.strip())
    return int(m.group(1)) if m else None


def sha(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def git(*args: str) -> None:
    subprocess.run(["git", *args], cwd=ROOT, check=True)


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        sys.exit(__doc__)
    folder = Path(args[0]).expanduser()
    replace = "--replace" in sys.argv
    files = sorted(p for p in folder.iterdir() if p.suffix.lower() in VIDEO_EXT)
    if not files:
        sys.exit(f"❌ {folder} mein koi video nahi mili.")

    if not SANDBOX:
        git("pull", "-q", "--rebase")
    g = load_global()
    stories = [Story(sid) for sid in g["stories"]]
    s = max((st for st in stories if st.state.get("clip_pack") is not None), key=lambda x: x.start, default=None)
    if not s:
        sys.exit("❌ Koi Clip Pack wali story nahi mili (story approve hone ke baad Clip Pack banta hai).")
    cp = s.state["clip_pack"]
    hashes = cp.setdefault("hashes", {})  # sha → CLIP number (pehle se import hui)
    print(f"Story: {s.data['title']} | {len(files)} videos in {folder}\n")

    # pehle saare naam ek Gemini call mein scenes se milao (Flow naam = scene ka description) — tez
    unnamed = [p for p in files if number_from_name(p.name) is None]
    hints = clippack.identify_names(s, [(p.name, p.name) for p in unnamed]) if unnamed else {}
    seen, report = {}, []
    for path in files:
        digest = sha(path)
        if digest in seen:
            report.append((path.name, "⏭ duplicate (isi folder mein) — skip"))
            continue
        seen[digest] = path
        if digest in hashes:
            report.append((path.name, f"⏭ pehle se import (CLIP {hashes[digest]:02d}) — skip"))
            continue
        num = number_from_name(path.name)
        how = "naam se"
        hint = hints.get(path.name)
        if num is None and hint and hint[1] >= 0.6 and str(hint[0]) not in cp["received"]:
            num, how = hint[0], f"naam+AI {hint[1]:.0%}"
        if num is None:
            num, conf = clippack.identify(s, path)
            how = f"AI {conf:.0%}"
            if num is None or conf < 0.45:
                report.append((path.name, "🤔 pehchaan nahi paya — naam mein 'clip NN' likh ke dobara chalao"))
                continue
        if str(num) in cp["received"] and not replace:
            report.append((path.name, f"⚠️ CLIP {num:02d} pehle se hai — skip (badalna ho to --replace)"))
            continue
        label = clippack.receive(s, num, "pending")
        if not label:
            report.append((path.name, f"❌ CLIP {num} is story mein nahi hai"))
            continue
        msg = tg.send_video(path, f"🎬 CLIP {num:02d} — {tg.esc(label)}")
        fid = (msg.get("video") or msg.get("document") or {}).get("file_id")
        s.state["clip_pack"]["received"][str(num)] = fid
        hashes[digest] = num
        s.save()
        report.append((path.name, f"✅ CLIP {num:02d} — {label} ({how})"))

    for name, result in report:
        print(f"{name[:48]:48s}  {result}")

    # story-wise summary
    items = [i for i in s.state["image_pack"]["items"] if i["kind"] == "scene"]
    rec = s.state["clip_pack"]["received"]
    print("\nStory-wise:")
    lines = []
    for part in sorted({i["part"] for i in items}):
        row = [i for i in items if i["part"] == part]
        have = [i for i in row if str(i["no"]) in rec]
        miss = [f"{i['no']:02d}" for i in row if str(i["no"]) not in rec]
        line = f"Part {part}: {len(have)}/{len(row)}" + (f"  baaki: CLIP {', '.join(miss)}" if miss else "  ✅")
        print("  " + line)
        lines.append(line)
    tg.send("📦 <b>Clips import</b> — " + tg.esc(s.data["title"]) + "\n" + "\n".join(tg.esc(x) for x in lines))

    if not SANDBOX:
        git("add", "stories")
        subprocess.run(["git", "-c", "user.name=vikram641", "-c", "user.email=tech.claude@gomechanic.in", "commit", "-q",
                        "-m", "state: import clips"], cwd=ROOT)
        git("push", "-q")
        print("\n✅ State GitHub par push ho gayi.")


if __name__ == "__main__":
    main()
