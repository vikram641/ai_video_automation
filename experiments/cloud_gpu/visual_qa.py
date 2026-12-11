"""Strict semantic review contract; reviewer implementation is injected."""
import json
import os
import tempfile
from pathlib import Path
from .references import digest

DIMENSIONS = ("relevance", "clarity", "character_consistency", "composition")

def parse_review(raw):
    data = json.loads(raw)
    scores = data.get("scores", {})
    if any(type(scores.get(k)) is not int or not 0 <= scores[k] <= 10 for k in DIMENSIONS):
        raise ValueError("Invalid visual QA scores")
    if type(data.get("critical")) is not bool:
        raise ValueError("Missing critical flag")
    issues = data.get("issues")
    if not isinstance(issues, list) or any(not isinstance(x,str) for x in issues):
        raise ValueError("Invalid issues")
    return {"scores":scores,"critical":data["critical"],"issues":issues}

def review_asset(asset, approval, reviewer, *, expected, threshold=8):
    if not 8 <= threshold <= 10:
        raise ValueError("Invalid QA threshold")
    asset, approval = Path(asset), Path(approval)
    before = digest(asset)
    report = parse_review(reviewer(asset, expected))
    if digest(asset) != before:
        raise RuntimeError("Asset changed during review")
    passed = not report["critical"] and not report["issues"] and min(report["scores"][k] for k in DIMENSIONS) >= threshold
    record = dict(report, approved=passed, sha256=before, expected=expected)
    approval.parent.mkdir(parents=True,exist_ok=True)
    fd,tmp = tempfile.mkstemp(dir=approval.parent)
    try:
        with os.fdopen(fd,"w",encoding="utf-8") as f:
            json.dump(record,f,ensure_ascii=False)
        os.replace(tmp,approval)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)
    return record
