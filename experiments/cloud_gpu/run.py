"""Single entry point for experimental topic-to-video jobs."""
import argparse
import hashlib
import json
import time
from pathlib import Path
from .planner import plan, validate
from .controller import run

def execute(topic, facts_file, work, seconds=7200, model="qwen2.5:7b"):
    if not 1 <= seconds <= 43200:
        raise ValueError("Invalid session budget")
    start = time.monotonic()
    work = Path(work).resolve()
    work.mkdir(parents=True, exist_ok=True)
    if facts_file == "auto":
        research_path = work / "research.json"
        if research_path.exists():
            record = json.loads(research_path.read_text(encoding="utf-8"))
            if record["topic"] != topic:
                raise ValueError("Research topic changed; use a new output directory")
        else:
            from .research import collect
            record = {"topic":topic,"sources":collect(topic)}
            tmp = research_path.with_suffix(".tmp")
            tmp.write_text(json.dumps(record,indent=2),encoding="utf-8")
            tmp.replace(research_path)
        facts = json.dumps(record["sources"],ensure_ascii=False)
    else:
        facts = Path(facts_file).read_text(encoding="utf-8")
    fingerprint = hashlib.sha256(json.dumps([topic,facts,model]).encode()).hexdigest()
    manifest = work / "manifest.json"
    if manifest.exists():
        saved = json.loads(manifest.read_text(encoding="utf-8"))
        if saved.get("input_sha256") != fingerprint:
            raise ValueError("Inputs changed; use a new output directory")
        validate(saved)
    else:
        job = plan(topic, facts, model)
        job["input_sha256"] = fingerprint
        tmp = manifest.with_suffix(".tmp")
        tmp.write_text(json.dumps(job,indent=2),encoding="utf-8")
        tmp.replace(manifest)
    remaining = int(seconds - (time.monotonic()-start))
    if remaining <= 0:
        raise TimeoutError("Planning exhausted session budget")
    return run(manifest, work / "render", remaining)

if __name__ == "__main__":
    p=argparse.ArgumentParser()
    p.add_argument("topic")
    p.add_argument("facts_file")
    p.add_argument("work")
    p.add_argument("--seconds",type=int,default=7200)
    p.add_argument("--model",default="qwen2.5:7b")
    a=p.parse_args()
    print(execute(a.topic,a.facts_file,a.work,a.seconds,a.model))
