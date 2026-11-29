"""Render preview stills of 3D library objects (all designs) + a contact sheet, to check how they look.

    .venv/bin/python tools/shorts_preview.py OUT_DIR name1 name2 ...     # chosen objects
    .venv/bin/python tools/shorts_preview.py OUT_DIR --all

Files with syntax errors are reported and left out of the registry so they can't break other renders.
"""
from __future__ import annotations

import json
import subprocess
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from pipeline.shorts import library, render  # noqa: E402


def main() -> None:
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    out = Path(sys.argv[1]).resolve()
    out.mkdir(parents=True, exist_ok=True)
    lib = library.scan()
    broken = {}
    for name, item in lib.items():  # syntax check everything → broken files never enter the registry
        for d in list(item["designs"]):
            err = render._syntax_check(library.OBJ_DIR / name / f"{d}.tsx")
            if err:
                broken[f"{name}/{d}"] = err
                item["designs"].remove(d)
    lib = {k: v for k, v in lib.items() if v["designs"]}
    library.sync()  # library.json (all files)
    library.write_registry(library.OBJ_DIR, lib, "REGISTRY", "META")  # registry only with valid files
    library.write_pending_registry({})
    names = sorted(lib) if sys.argv[2] == "--all" else [library.slug(n) for n in sys.argv[2:]]
    for k, e in broken.items():
        print(f"SYNTAX ERROR {k}: {e}")
    with tempfile.TemporaryDirectory() as tmp:
        bundle = Path(tmp) / "bundle"
        r = render._npx("bundle", f"--out-dir={bundle}")
        if r.returncode != 0:
            sys.exit("BUNDLE FAILED:\n" + (r.stderr or r.stdout)[-3000:])
        pngs = []
        for n in names:
            if n not in lib:
                print(f"MISSING {n} (no valid design file)")
                continue
            for d in lib[n]["designs"]:
                png = out / f"{n}_{d}.png"
                r = render._npx("still", str(bundle), "ObjectPreview", str(png),
                                f"--props={json.dumps({'object': n, 'design': d})}", "--frame=36", "--scale=0.5", timeout=600)
                log = (r.stdout or "") + (r.stderr or "")
                if r.returncode != 0 or not png.exists():
                    lines = [ln.strip() for ln in log.splitlines() if "Error" in ln or "error" in ln][:6]
                    print(f"RENDER ERROR {n}/{d}: " + " | ".join(lines)[:900])
                else:
                    print(f"OK {n}/{d} -> {png}")
                    pngs.append(png)
    if pngs:
        sheet = out / "sheet.png"
        cols = min(4, len(pngs))
        lst = out / "list.txt"
        lst.write_text("".join(f"file '{p}'\n" for p in pngs))
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(lst),
                        "-vf", f"scale=360:-1,tile={cols}x{(len(pngs) + cols - 1) // cols}", "-frames:v", "1", str(sheet)])
        print(f"SHEET {sheet}")


if __name__ == "__main__":
    main()
