# Phase 2 — editorial quality gate (first increment)

Base: uploaded main ZIP overlaid with Phase 1.3A, 1.3B and 1.3B.1. No renderer or Telegram command changes.

- Existing research and script prompts retained; source URL presence required. Knowledge-only fallback is explicitly marked and rejected. URLs are not independently verified; existing Google Search/RSS research is still the evidence source.
- Independent task-routed critic scores six dimensions, flags unsupported claims and blocking issues. Three bounded draft attempts by default; no rejected best-attempt fallback. Invalid schema, length, missing visuals, unknown cast references and duplicate narration are rejected. Cleaned output is checked again.
- Quality report is stored in script JSON. Existing audio alignment and render timeline remain unchanged.
- Optional OPENROUTER_CRITIC_MODEL; existing OPENROUTER_API_KEY and Gemini fallback. No new required secret.
- Tests: `python -m unittest tests.test_phase2 -v` (9 passed), `python -m unittest discover -s tests -p 'test_phase1*.py' -v` (9 passed), `python -m compileall -q pipeline` (passed), Python 3.13 local. CI Python 3.12, live provider calls and rendering not run here.
- Remaining Phase 2: independent source verification, claim-to-source mapping, critic integration live test, richer scene direction and audio alignment improvements. This patch is deliberately a first increment, not full Phase 2 completion. Strict gates can stop jobs when research quota or model quality is insufficient.
- Apply as patch.zip using existing apply-patch workflow; manually run Phase 1.3 regression tests (now includes Phase 2). Then generate a new topic and inspect script JSON/Telegram logs. Revert the patch commit to roll back.
