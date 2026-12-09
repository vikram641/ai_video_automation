# Phase 1.3A — critical regression patch

Base: supplied ai_video_automation-main.zip. No Git commit metadata supplied.

Changes: isolate prop camera fitting from FitBox and onCreated; fixed set camera with geometry checks retained; critical visual QA veto; serialized cache restoration and version bump; nonfatal cache write errors; reject missing explainer assets instead of unrelated substitutions; preserve legacy news fallback; photo client context and bounded closed-client retry; clearer photo status; CI regression workflow on main and phase branches.

Validation: Python compileall passed; six dependency-free regression tests passed (mocked APIs, not live provider tests). Offline npm ci failed ENOTCACHED (zustand). TypeScript compilation and actual Remotion previews/video not run here. CI includes these checks. Inspect rocket and news_studio preview artifacts before live rerender. No guarantee of visual quality yet.

Remaining Phase 1.3B: multi-angle previews, deterministic geometry/image checks beyond existing checks, dedicated JSX repair, semantic verified fallback registry, full cache integrity and real provider validation. Current explainer fallback policy deliberately fails closed, so missing objects can block delivery. Existing generation retry still uses compiler feedback.

Deployment: existing apply-patch workflow unzips repository-relative files and pushes directly to main, even if dispatched from another branch. Upload archive as patch.zip to root on main, run apply-patch, then inspect Phase 1.3 regression tests. PATCH_TOKEN must permit workflow edits. Roll back by reverting patch commit (do not rerun the upload commit). No new secrets or dependencies.
