""".env mein ek value set karo — bina TextEdit ke (value screen par nahi dikhti).

    .venv/bin/python tools/set_env.py CLOUDFLARE_API_TOKEN
    .venv/bin/python tools/set_env.py CLOUDFLARE_ACCOUNT_ID --github   # GitHub secret bhi update
    .venv/bin/python tools/set_env.py CLOUDFLARE_API_TOKEN --github-only   # sirf GitHub, .env nahi badlega
"""
import getpass
import subprocess
import sys
from pathlib import Path

ENV = Path(__file__).resolve().parent.parent / ".env"
REPO = "vikram641/ai_video_automation"

if len(sys.argv) < 2:
    sys.exit(__doc__)
key = sys.argv[1].strip().upper()
value = getpass.getpass(f"{key} paste karo (dikhega nahi) aur Enter: ").strip().strip("'\"")
if not value:
    sys.exit("❌ Khaali value — kuch nahi badla.")

if "--github-only" in sys.argv:
    subprocess.run(["gh", "secret", "set", key, "-R", REPO], input=value, text=True, check=True)
    sys.exit(f"✅ Sirf GitHub secret {key} update hua (local .env waisa hi hai).")

lines = ENV.read_text().splitlines() if ENV.exists() else []
out, found = [], False
for line in lines:
    if line.split("=", 1)[0] == key:
        out.append(f"{key}={value}")
        found = True
    else:
        out.append(line)
if not found:
    out.append(f"{key}={value}")
ENV.write_text("\n".join(out) + "\n")
print(f"✅ .env mein {key} save ho gaya ({len(value)} characters).")

if "--github" in sys.argv:
    subprocess.run(["gh", "secret", "set", key, "-R", REPO], input=value, text=True, check=True)
    print(f"✅ GitHub secret {key} bhi update ho gaya.")
