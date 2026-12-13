"""Gemini calls with a shared model chain. A model that says its daily quota is exhausted (429) is skipped for
the rest of this process instead of being retried with sleeps; 503/busy gets a short backoff."""
from __future__ import annotations

import time
import json
import os
import threading
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

_budget_lock = threading.Lock()
_budget_path = Path("state/gemini_budget.json")


def reserve_request(purpose: str = ""):
    """Count attempted requests, including retries, before sending them."""
    with _budget_lock:
        day = datetime.now(ZoneInfo("America/Los_Angeles")).date().isoformat()
        limit = int(os.getenv("GEMINI_DAILY_BUDGET", "55"))
        object_reserve = int(os.getenv("GEMINI_OBJECT_GEN_RESERVE", "15"))
        final_qa_reserve = int(os.getenv("GEMINI_FINAL_QA_RESERVE", "10"))
        if min(object_reserve, final_qa_reserve) < 0 or object_reserve + final_qa_reserve >= limit:
            raise ValueError("Invalid Gemini budget configuration")
        data = json.loads(_budget_path.read_text()) if _budget_path.exists() else {}
        if data.get("day") != day:
            data = {"day": day, "used": 0, "by_purpose": {}}
        if purpose == "final_qa":
            ceiling = limit
        elif purpose == "object_generation":
            ceiling = limit - final_qa_reserve
        else:
            ceiling = limit - object_reserve - final_qa_reserve
        if data["used"] >= ceiling:
            raise RuntimeError(f"Gemini daily request budget reached ({data['used']}/{ceiling}, {purpose or 'general'})")
        data["used"] += 1
        counts = data["by_purpose"]
        key = purpose or "general"
        counts[key] = counts.get(key, 0) + 1
        _budget_path.parent.mkdir(parents=True, exist_ok=True)
        tmp = _budget_path.with_suffix(".tmp")
        tmp.write_text(json.dumps(data, indent=2))
        tmp.replace(_budget_path)
        print(f"[GEMINI BUDGET] {data['used']}/{limit} purpose={key}", flush=True)


from .config import CFG, secret

_exhausted: set[str] = set()
_client = None


def make_client(timeout: int | None = None):
    """Gemini client hamesha v1beta par: `gemini-flash-latest` jaise alias sirf v1beta mein hain. Naya google-genai
    default v1 leta hai → GitHub par 404 'models/gemini-flash-latest is not found for API version v1' (2026-11-29)."""
    from google import genai
    from google.genai import types
    opts = {"api_version": "v1beta"}
    if timeout:
        opts["timeout"] = timeout
    return genai.Client(api_key=secret("GEMINI_API_KEY"), http_options=types.HttpOptions(**opts))


def client():
    global _client
    if _client is None:
        from google import genai
        from google.genai import types
        # timeout: ek atki hui call poora run na roke (2026-11-29: 16 min hang hua)
        _client = make_client(timeout=180_000)
    return _client


def models(quota: str = "") -> list[str]:
    chain = [CFG["models"]["text"], *CFG["models"].get("text_backups", []),
             CFG["models"].get("text_fallback", "gemini-flash-lite-latest")]
    return [m for m in dict.fromkeys(chain) if quota + m not in _exhausted]


def generate(contents, config, validate=None, quota: str = "", purpose: str = ""):
    """Try each model; returns the first response whose text passes validate(text) (if given).
    quota = alag limit wali calls ka tag (jaise "search:") — search ki limit khatam ho to normal calls na rukein."""
    last = None
    for model in models(quota):
        for attempt in range(2):
            reserve_request(purpose)
            try:
                r = client().models.generate_content(model=model, contents=contents, config=config)
                if validate:
                    validate(r.text)
                print(f"[LLM SUCCESS] provider=gemini model={model} quota={quota}", flush=True)
                return r
            except Exception as e:  # noqa: BLE001
                last = e
                msg = str(e)
                if "client has been closed" in msg.lower() and attempt == 0:
                    global _client
                    _client = None
                    continue
                if "RESOURCE_EXHAUSTED" in msg or "429" in msg:
                    _exhausted.add(quota + model)  # aaj ki limit khatam → is run mein skip
                    break
                if "timed out" in msg.lower() or type(e).__name__.endswith("Timeout") or "504" in msg or "DEADLINE" in msg:
                    _exhausted.add(quota + model)  # model atka hua hai → is run mein agla model
                    break
                if any(c in msg for c in ("503", "UNAVAILABLE", "500")):
                    time.sleep(6 * (attempt + 1))
                    continue
                if validate and isinstance(e, ValueError):  # galat JSON → agla attempt
                    continue
                raise
    raise RuntimeError(f"Gemini models available nahi: {last}")
