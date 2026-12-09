# Phase 1.3B
Based on original repository plus Phase 1.3A (deployed commit 3e0b098).
Three preview views at different frames; worst-view QA gate; per-candidate TypeScript check; bounded existing LLM repair rounds with actual failing source; geometry visibility and vertex checks; cache version bump. Existing strict missing-asset gate remains. No automatic semantic substitution or deterministic JSX rewriting: deferred to avoid false matches and source corruption. Interior views use modest lateral camera shifts rather than exterior orbit.
Run `python -m unittest discover -s tests -p 'test_phase1*.py' -v` and manually dispatch Phase 1.3 regression tests. Live provider and rendering validation pending. Three vision calls per candidate increase cost and runtime.
