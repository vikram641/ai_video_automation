# AI Story Pipeline (pokopeai) — project context

Roz 1 AI animal-story reel, har 7 din ek nayi 7-part story. Instagram **@pokope_ai** + Facebook Page
**pokopeai** par auto-post; YouTube abhi manual. Owner se baat **Hinglish** mein karo.
Setup steps (user ke liye): `SETUP.md`. Ye file: decisions, current state, gotchas.

> Is file ko har change ke baad update karo (same session mein).

## Kaise chalta hai
- GitHub Actions `.github/workflows/tick.yml` har ghante (08:30–20:30 IST) `python -m pipeline tick` chalata hai.
- `pipeline/tick.py` = idempotent state machine. State JSON repo mein commit hota hai
  (`state/pipeline.json`, `stories/<start>_<slug>/{story.json,state.json}`). Media git mein nahi —
  scene images/clips Telegram `file_id` ke roop mein rehte hain (Telegram = free storage, getFile ≤ 20 MB).
  Final reel har run par dobara render hoti hai agar `work/` mein nahi hai (Actions = fresh machine).
- Human-in-loop: bot (@Social_story_ai_bot) Telegram par scenes + Kling prompts bhejta hai; user Kling/Hailuo
  free web credits se clips banake **scene message ko reply** karta hai. Free video API exist nahi karti.

## Daily / weekly flow
| Time (config.yaml) | Kya |
|---|---|
| Part 5 ke din `story_time` (10:00) | Bot agli story ka idea poochta hai: Gemini ke 3 ideas, ya user apna likhe |
| Jawab aate hi / part 6 ke din 10:00 deadline | Gemini poori 7-part story ek call mein likhta hai → approval (`/ok`, `/redo <feedback>`) |
| `prepare_time` 09:00 | Aaj ke 6 scenes ki images (FLUX.2 Klein) + prompts Telegram par |
| saari clips aate hi | Reel assemble → preview Telegram par |
| `clip_deadline` 17:00 tak clips adhoori | **Aaj post nahi.** Story (aur aage ki stories) 1 din khisakti hai; aayi clips save; agle din reminder, same scenes |
| `publish_time` 19:00 | Instagram Reel + Facebook Reel (+ YouTube jab on) |

User ka faisla (2026-10-20): image-motion fallback **nahi** chahiye — clips nahi = us din post nahi, wahi part agle din.
`/postnow` se user khud force kar sakta hai (missing scenes image-motion se).

## Stack (sab free tier)
- **Story:** Gemini `gemini-flash-latest` (resolved gemini-3.8-flash). `gemini-2.5-flash` naye users ke liye 404 deta hai.
  Key ek Firebase project (Spark/free plan) se hai.
- **Images:** Cloudflare Workers AI `@cf/black-forest-labs/flux-2-klein-4b` — multipart (`prompt`, `width`, `height`,
  `input_image_0..3`). 768x1344 native vertical, character ref images se consistency achhi. ~160 neurons/image
  + chhoti refs. Account **Workers Free** plan: 10k neurons/din, upar 429 (charge nahi). Model tests mein quota mat jalao.
  flux-1-schnell sirf square + width/height reject karta hai; flux-2-dev kapde badal deta hai.
- **Voice:** edge-tts — Hindi mein sirf `hi-IN-MadhurNeural` (M) + `hi-IN-SwaraNeural` (F); characters ko `pitch` se alag karte hain.
  Narrator = Swara.
- **Captions/title/watermark:** Pillow + raqm se PNG overlays (`pipeline/overlays.py`), fonts `assets/fonts/` (Noto, OFL).
  ffmpeg libass par depend nahi — Homebrew ffmpeg 8 mein libass nahi hai, aur ek static build mein Devanagari shaping tooti thi.
- **Video:** ffmpeg (`pipeline/video.py`): clip loop/trim ya zoompan, TTS lines `adelay`+`amix`, music `assets/music/<mood>/`.
- **Publish:** Meta Graph API v25 — IG resumable upload (`rupload.facebook.com/ig-api-upload`), FB `video_reels`.
  Page token never-expiring (long-lived user token → `me/accounts`), helper `tools/meta_setup.py`.
  Permissions granted: pages_show_list, pages_read_engagement, pages_manage_posts, instagram_basic,
  instagram_content_publish, instagram_manage_comments, business_management. Meta app "pokopeai pipeline"
  (id 1881857719842777) development mode — publish/App Review ki zaroorat nahi.
- **YouTube:** code ready (`pipeline/publish/youtube.py`) par `publish.youtube: false` — unaudited API projects ki uploads
  "Locked as private" ho jaati hain (baad mein public nahi hoti). Tab tak bot title/desc/tags Telegram par bhejta hai.

## Content decisions
- Characters `characters/<slug>/character.yaml` + `ref_front.png`: **shera** (lion), **tiger**, **rani** (lioness, romance
  ke liye; ref image abhi nahi bani — pehle prepare par auto-banegi). User `/setchar` se ya git push se badal sakta hai.
  Open question: Shera/Tiger ka construction-worker look har story mein rahega (ref image look decide karti hai).
- Dialogue: Devanagari Hindi, `story.dialogue_style` = mild desi gaali (abe, saala, kamina…), heavy/sexual/slur nahi
  (YouTube ads + IG reach). User ne gaali maangi thi.
- Music: Gemini har part ka `music_mood` (emotional/tense/happy/action) deta hai. User ne Bollywood music maanga —
  copyright ki wajah se nahi; royalty-free "bollywood style" tracks `assets/music/<mood>/` mein daalne hain (abhi khaali).
- IG captions max 5 hashtags, series tag `#pokopeai`, page_name `pokopeai`. "🤖 AI-generated story" har caption mein.
- Inspiration: Instagram page animalcity.india — apne characters, copy nahi.

## Status (updated 2026-10-20 night)
- ✅ Telegram, Gemini, Cloudflare, Meta (IG+FB) keys `.env` mein verified (`.env` gitignored, kabhi commit nahi).
- ✅ Offline simulation `python -m tests.test_tick_sim` pass (idea flow, postpone, /skip, /postnow, redo, no double post).
- ✅ Demo reels render (`python -m pipeline demo`).
- ✅ LIVE on GitHub Actions: vikram641/ai_video_automation (private), 8 secrets set (YouTube ke baaki).
  First run 2026-10-20 00:21Z: story "Shera Aur Rani: Ishq Ki Dastaan" (romantic, cast rani/shera/tiger),
  Part 1 = 2026-10-20. Pre-launch Telegram messages skipped via telegram_offset.
- 🟡 YouTube: channel **pokopeai** (UCQjbQH5OMz_4bbih0DgipkQ — NOT the user's "Vikram Fitness" channel on the
  same Google account; youtube_auth.py forces the channel picker and prints the channel name). Cloud project
  `pokopeai-pipeline` (number 638748100325) in a separate Google account (gomechg@gmail.com), consent screen In production,
  links = public repo vikram641/pokopeai (GitHub Pages). 3 YOUTUBE_* secrets uploaded. `publish.youtube` still false
  until the API audit is approved. **Audit form SUBMITTED 2026-10-20 17:01 IST** (from gomechg@gmail.com; default quota,
  endpoints videos.insert/channels.list/playlists.insert/playlistItems.insert; evidence files in
  ~/Downloads/pokopeai_audit_evidence incl. upload-script PDF + architecture/user-flow diagrams; demo script
  tools/youtube_audit_demo.py). On approval: set publish.youtube: true + youtube_privacy: public, push.
- ✅ Real publish verified 2026-10-20: test reel posted to IG (REELS + first comment) and FB Reel
  (published, copyright check clean) via pipeline/publish/meta.py. User will delete the test posts.
- ⏳ Music tracks; Rani ref image; first full scheduled run with Kling clips.

## Commands
```bash
.venv/bin/python -m pipeline tick          # asli run (.env se)
.venv/bin/python -m pipeline demo          # bina keys sample reel → work/demo.mp4
.venv/bin/python -m tests.test_tick_sim    # offline hafte ka simulation
.venv/bin/python tools/telegram_chat_id.py # chat id
.venv/bin/python tools/meta_setup.py       # Meta page token / ids → .env
.venv/bin/python tools/youtube_auth.py client_secret.json
```

## Gotchas
- Clips ab **Google Flow (Veo)** se (Kling/Hailuo free nahi mile). Har scene: image (caption = header) + reply mein ek
  strict Flow prompt (`pipeline/prompts.py`: 9:16/8s, start frame, action, Hindi dialogue w/ lip-sync, looks, rules).
  Dono message ids scene se mapped. `/prompts` = open part ke prompts dobara. Veo API = paid only (no free tier;
  Lite ~$0.05/s) — user ne abhi manual Flow chuna.
- Cloudflare safety filter ("flagged", code 3030) romantic close-ups rokta hai → `images.soften()` retry, phir no-refs,
  phir text-only scene (Flow Text-to-Video). Story prompt mein family-friendly rule.
- `.env` ko TextEdit se mat kholo (purani copy save hokar values mitati hai — 3 baar hua). `tools/set_env.py KEY --github`.
  Local `.env` mein Meta/YouTube values abhi KHAALI hain; GitHub secrets complete hain → tests GitHub par chalao.
- Pipeline Cloudflare account = NEW dedicated account (3f6a…) for both local and GitHub (user confirmed 2026-10-20);
  FixMoney's account (d41c…) is not used.
- Background consistency: story.json has `locations` {key: ~40-word fixed description}, part `time_weather`, scene
  `location`. Image prompt adds them; first image of a location in a part is passed to FLUX.2 as background ref
  (`tick._bg_ref`). Old stories get locations via `story.add_locations()` on first prepare. Tested 2026-10-20: same
  garage/neon/rain across scenes — but poses can get static (ref copies pose); watch action scenes.
- **Voice = clip ki apni awaaz** (user ka faisla 2026-10-20): Flow prompt mein DIALOGUE (lip-sync) + VOICEOVER
  (narrator) dono; `video.voice_source: clip` → no TTS for scenes with a voiced clip (TTS only if a scene has no clip,
  e.g. /postnow). edge-tts is blocked from GitHub runners → Gemini TTS fallback (`gemini_voice` per character).
  Transitions: same location = dissolve, location change = fadeblack (`video._transition`). Captions small (52px).
  Final reel bitrate capped 6M (~35MB); Telegram preview uses 720p copy if > 48MB.
- **AI editor** (`pipeline/editor.py`, `video._build_edited`): when every scene has a voiced clip, Gemini (video input,
  free) returns an EDL — trim, speed segments (slow-mo 0.6–0.85 / fast 1.15–1.5, forced 1.0 over speech), speech
  window (captions timed to it), per-cut transition (cut/dissolve/fadeblack/slide/zoom). `editor.sanitize` clamps it;
  failure → `editor.simple`. EDL cached in part state (`edl`, `edl_clips`) so publish re-render matches the preview.
  Slow-mo uses minterpolate (`smooth_slowmo`). Plan ~2.5 min, render ~2 min on Mac.
- User prefs 2026-10-20: **no subtitles** (`video.captions: false`); pokopeai badge over Flow's ✦ watermark
  (`video.clip_badge` x=900,y=1040 in 1080x1920 — adjust if Flow moves it; AI disclosure kept in captions/YouTube flag).
- Weekly idea ask: `story.suggest_ideas` → 5 ideas with "📈 trend" line, Gemini + Google Search grounding (≈2 min;
  falls back to no-search JSON call). User replies 1–5 or own text.
- Telegram inline buttons: `idea:N` (✅ Ye wala under each idea), `story:ok` (Approve), `post:now` (🚀 Post karo).
  callback_query handled in `tick._handle_button` (answered late is fine — runs are hourly/manual).
- Ideas include `characters` (existing + max 2 new with species/gender/role/look); choosing one sets `g.cast` and
  auto-creates new `characters/<slug>/character.yaml` (`tick._create_character`); ref image made at first prepare.
- **Cast frozen per story**: `characters.snapshot()` copies yaml + ref into `stories/<id>/cast/`; all story-time loads
  use `load_story_cast` → edits/`/setchar` only affect the NEXT story.
- Flow watermark position auto-detected per reel (`video.detect_watermark`: edges common to all clips' time-average;
  2026-10-20 = (900,1736) 64px); badge covers it.
- Flow prompt has explicit Hindi pronunciation rules. Gemini free quota got exhausted on 2026-10-20 after heavy use
  (search grounding 429, model 503) → ideas retry: search → no-search → `text_fallback` model.
- **Trigger = cron-job.org** (account gomechg@gmail.com, job "pokopeai pipeline", crontab `17 3-15 * * *` UTC =
  8:47–20:47 IST, POST .../actions/workflows/tick.yml/dispatches body {"ref":"main"}, fine-grained PAT
  Actions RW on this repo only). GitHub's own `schedule` fired 2h late once → removed from tick.yml (2026-10-20).
- ✅ **First real episode published 2026-10-20 ~23:20 IST**: Part 1 "Shera Aur Rani" → FB reel 1842209266797228,
  IG reel DeuYtm9ivFo. IG binary upload of the 30 MB final failed once (rupload ProcessingFailedError); fix: publish
  order FB → IG, IG gets `video.ig_safe()` copy (Main@4.0, 2s GOP, 48 kHz) and falls back to FB reel `source` URL.
- Thumbnails: `video.make_thumbnail` (scene image + PART N/7 + hook) uploaded to FB reel; IG uses `thumb_offset`
  1.5 s (title + hook frame). YouTube manual for now.
- **Image Pack (2026-10-21, user's choice — images by the user in Google Flow, not API):** on story approval
  (`/ok`, ✅ Approve, or auto-approve) `imagepack.send_pack` sends one .txt with numbered images: IMG 01.. characters
  (main + side), then locations, then every Part·Clip scene. User sends images back with ONLY the number as caption →
  `imagepack.receive` (locations become bg anchors, characters replace story refs at prepare). At prepare, a part uses
  the user's scene image (`send_photo_id`, caption "CLIP n"), else Cloudflare fallback.
- **Daily clip prompt = ONE prompt per part** (`prompts.part_prompt`): common rules once + CLIP 1…N blocks
  ([IMAGE]/[TEXT]); sent as .txt + <code> chunks. Flow still makes one clip per block (Flow can't split one prompt).
- **Clips identified ONLY by caption number** (reply mapping as secondary); no number → bot asks to resend.
- Story now has `side_characters` (humans/animals with fixed looks) → `characters.add_side_cast` into the story
  snapshot (`data.side_cast`).
- **Weekly Clip Pack mode (default, `story.clip_mode: weekly`, 2026-10-21):** on approval the bot also sends
  `clippack` .txt with ALL clips of the week; CLIP number = that scene's IMG number. User sends all clips at once
  (caption/filename number, else Gemini watches the video → `clippack.identify`; reply with a number to correct).
  On each part's day `prepare_part` copies the part's clips from the pack → straight to AI edit → preview →
  🚀 Post. Missing clips are listed by CLIP number; deadline/postpone rules unchanged. `/clippack` resends.
  `daily` mode = old per-day scenes + one Flow prompt. Tests: tests/test_weekly_sim.py and tests/test_tick_sim.py.
- Image Pack images without caption are recognised by Gemini (`imagepack.identify`); reply to the bot's ✅ with a
  number to move it. Story fields: Gemini output is schema-enforced (pydantic) with model fallback chain.
- `/redo` feedback accumulates in `story.feedback_history` and may replace the cast (side characters take over).
- `PIPELINE_SANDBOX=1` → local test with separate `sandbox/` state (gitignored). Disable the GitHub workflow while
  testing locally (both read the same Telegram updates).
- Publish needs approval: `publish.require_approval: true` → only after `/postnow`.
- Schedule (user ne confirm kiya 2026-10-20): prepare 09:00 (run 9:47), clip_deadline 20:00, posting = jab user
  preview par 🚀 Post karo / /postnow dabaye → agle :47 run mein (`require_approval: true`; publish_time ignore hota hai).
- Cloudflare account (d41c…) shared with FixMoney Worker — 2026-10-20 7:12 UTC quota already exhausted without pipeline
  usage → likely FixMoney Workers AI eating the shared 10k neurons. Fix recommended: dedicated free Cloudflare account.
  Gemini image models have NO free tier on this key (429). `images.QuotaExceeded` → one Telegram notice/day, retry hourly.
- `catch_up()`: koi pichhla part unpublished hai (run skip / scenes nahi bane) → stories khisak jaati hain, chhoota part aaj.
- GitHub schedule: minute 0 avoid (runs dropped). Cron `17 3-15 * * *` = :47 IST. Naye repo par schedule shuru hone mein late ho sakta hai.
- TextEdit mein purani khuli `.env` save karne se values mit jaati hain (ek baar chat id gayab hui thi).
- Telegram photo caption limit 1024 — HTML beech se nahi kaatna (dialogue drop karte hain).
- Bot sirf `TELEGRAM_CHAT_ID` ki chat sunta hai.
- GitHub Actions cron UTC mein hai; free private minutes 2000/mahina (~600–900 use).

## Live state (2026-10-22 ~00:45 IST)
- LIVE story: "Diwali Ka Raaz" (`stories/2026-10-22_purana-khat-aur-bachpan-ka-raaz`, start 2026-10-21, cast = side
  characters Chhotu (ant) + Banti (rabbit) only). "Shera Aur Rani" archived (`state.archived`) after Part 1.
- Clip Pack: 39/42 received (missing CLIP 29, 32 = Part 5 clips 1,4; CLIP 43 = Part 7 clip 3; prompts sent).
- ✅ Diwali Part 1 published 2026-10-22 ~00:55 IST: FB reel 1134466112630990, IG reel DexIp5lDQZ1 (IG via 2nd
  attempt; fallback now waits up to 3 min for FB `source`). User's Approve tap never reached the bot (no
  callback in updates) — approval taken from chat. Part 2 = 22 Oct (preview ~9:47, post 19:30). Schedule: preview ~9:47 AM, Approve →
  post at publish_time 19:30 (cron runs :47 → ~19:47), clip_deadline 18:00.
- `pipeline/gemini.py`: shared model chain; quota-exhausted models (429) skipped for the run. On 2026-10-21 the free
  quota for gemini-flash-latest / 3.7 ran out after heavy testing; 3.5-flash still worked.
- Bulk uploads (>3 videos) → one summary + missing-clip prompts instead of per-clip acks.

- **Zip import (preferred for weekly media):** `tools/import_zip.py ~/Downloads/<flow>.zip` — safe extract, dedupe by
  sha256 (also vs earlier imports `state.media_hashes`), number from name ("img/clip NN") → one Gemini call matching
  all Flow file names (`imagepack/clippack.identify_names`) → per-file vision fallback. Media stored as private
  GitHub Release assets (`pipeline/storage.py`, refs `gh:media-<story_id>/clip_05.mp4`; workflow has GH_TOKEN) —
  no Telegram spam. Sends one summary + missing-clip prompts. `--replace` to overwrite. Sandbox uses
  `sandbox-media-*` tags. Tested 2026-10-22 (dup skipped, 4/4 matched, download back OK).
- `tools/import_clips.py` (folder) still uploads via Telegram — prefer import_zip.

- **Publish retries forever (2026-10-22, tightened 2026-10-23):** `_post_platforms` tries each platform
  `publish.retries_per_run` (6) times per run, `retry_wait_seconds` (300) apart — IG failed once on 10-22 and only went
  up an hour later on the next cron run. Workflow timeout 90 min. No cap across runs. As soon as ONE platform posts, the part is `published` (story moves on); missing platforms are
  retried every run by `retry_pending_platforms` (up to 3 days). Final reel is saved once to GitHub storage
  (`ps.final_ref`) so retries don't re-render. Telegram: first failures + every ~6th, and a ✅ when it finally posts.

## Video quality guards (2026-10-23, after Part 2 freeze + Part 3 duplicate clip)
- RCA Part 3: same clip landed on two CLIP numbers (10=24, 12=28, 16=23, 18=21, 36=38). Script's fault: dedupe only
  by Telegram `file_unique_id` (same video sent as video + file = different ids), per-clip filename matching with no
  one-to-one rule, 0.6 threshold. RCA Part 2: xfade offsets used container duration (audio longer) → frozen tail.
- `pipeline/dedupe.py`: frame fingerprint (2 tiny gray frames @1.5 s/4 s), THRESHOLD 8. Stored per clip in
  `clip_pack.sigs`. Used by Telegram bulk intake (`_prefetch_name_hints`/`_DUP_UIDS`) and `tools/import_zip.py`.
- `clippack.assign_batch`: all unnamed clips → ONE Gemini call (ASCII temp names, Flow names have "…"), one-to-one.
- `pipeline/qa.py` gate before every preview: missing clip, duplicate clips, video vs audio length >0.3 s, freeze
  >1.5 s (incl. freeze running to the end — ffmpeg logs no duration for it), black >1 s. Fail → no preview, Telegram
  lists problems; publish blocked while `qa_problems`; `/qaok` overrides. Test: `python -m tests.test_qa`.
- 2026-10-23: Diwali pack remapped from ~/Downloads/Diwali_ka_raaz_videos_clip (46 files → 41 unique, all 41
  placed, verified by eye). Only CLIP 34 (Part 5 scene 6) truly missing. Part 3 reset + rebuilt via dispatch.

## /instant video (2026-10-24, user request)
- Story se bilkul alag: `/instant` → clips sequence mein (aane ka order = jodne ka order) → `/done` → 1 ghante baad
  IG + FB. `/cancel` (session ya pending job), preview par ❌ Cancel button, `/instantok` = QA fail ke bawajood post.
- `pipeline/instant.py`. Tick sirf inbox handle karta hai (`instant.handle_message/handle_button`,
  `instant_update_ids` → ye videos Clip Pack intake se bahar) aur `.github/workflows/instant.yml` dispatch karta hai
  (tick.yml ko `actions: write`). Runner `python -m pipeline instant`: download → fingerprint dedupe → normalize
  1080x1920/30fps (silent audio agar nahi) → 0.3 s crossfade → Flow ✦ delogo + pokopeai mark → `qa.check` →
  Gemini caption (5 hashtags, #pokopeai) → preview → due tak wait (Telegram sirf peek, offset nahi badalta) → FB → IG
  (same retries). Alag workflow = 60 min wait story ke daily runs block nahi karta (~60–90 Actions min per video).
- State: `state/instant/session.json`, `<id>.json` (spec), `<id>.tick.json` (tick: cancel/force/dispatched_at),
  `<id>.run.json` (runner) — alag owners, dono workflows ke commits conflict nahi karte. Tick 110 min baad adhoora
  job dobara dispatch karta hai. Config `instant: delay_minutes 60, transition_seconds 0.3, min_cancel_minutes 15`.
- Tick hourly hai → bot ka "clips bhejo" jawab / `/done` agle :47 run mein padha jata hai; due = /done message ka
  time + 60 min (kam se kam preview ke 15 min baad). Clip ≤ 20 MB (Telegram bot download limit).
- Test: `python -m tests.test_instant`.
- Lost Approve taps (22–24 Oct, offset 99711914 atka): GitHub par getUpdates ne ek baar 7 pending mein se sirf 1
  diya → `tg.get_updates` ab khaali aane tak drain karta hai aur `telegram: N update(s)` log karta hai. Purane 7
  updates (99711914–20) shayad 24 h expiry se gaye. Agar phir taps khoye to log ka count dekho.
- Instant runner tick ke state commit ke BAAD dispatch hota hai (`work/instant_dispatch` marker → tick.yml step);
  pehle runner purana repo dekh ke 0.4 s mein khaali band hua tha.

## Exact 7:30 posting (2026-10-24, user: "7:30 best time hai, late post viral nahi hoga")
- Pehle: cron :47 → post ~7:47+, aur IG processing/retries post time par → 20–30 min late.
- Ab: `tick.stage()` — publish_time se ≤ `schedule.stage_minutes` (45) pehle wale run (6:47) mein, agar approved:
  FB reel upload with `video_state=SCHEDULED, scheduled_publish_time=19:30` (Facebook khud theek time par post karta
  hai; ≥10 min aage hona chahiye) + `meta.instagram_prepare` (upload + processing FINISHED, retries/fallback yahin) →
  `ps.staged = {facebook, facebook_at, ig_container, ig_container_at}`.
- Publish gate: `secs_to_publish <= 180` → `time.sleep(secs)` → `publish()`; `_post_platforms` staged FB URL lauta
  deta hai, IG `meta.instagram_publish(container)` (2–3 s, fail → normal upload).
- **Needs a 2nd cron-job.org job at 19:28 IST** (same POST as the hourly one). Bina uske 7:47 run publish karega
  (FB phir bhi 7:30 par, Facebook ke schedule se).
- Approve 6:47 ke baad aaya → 19:28 run normal upload theek 7:30 par shuru karta hai.
- Instant: Approve ke baad due 12+ min door ho to `_stage` (FB scheduled at due + IG prepare). Title staging ke baad
  badla → scheduled FB reel `meta.delete_video` se hatao, dobara stage.
- `meta.instagram_reel` = `instagram_prepare` + `instagram_publish`. Processing error (2207076) par ab FB reel ke
  `source` URL se naya container (pehle fallback sirf upload fail par chalta tha).

## Next session checklist
- 2026-10-21 ~9:47 IST: Part 2 should arrive automatically via cron-job.org → verify run + Telegram messages
  (first part using locations/bg-refs, narrator VOICEOVER in Flow prompt, pronunciation rules).
- Trend ideas (Google Search grounding) untested end-to-end because Gemini free quota was exhausted on 10-20.
- Local `.env` lacks META_* and YOUTUBE_* values (GitHub secrets are complete). Re-run tools/meta_setup.py /
  tools/youtube_auth.py only if local publishing is needed.
- Optional: user may regenerate the cron GitHub PAT (it was pasted in chat once; scope = Actions RW on this repo).
- YouTube: wait for API audit email (gomechg@gmail.com) → set publish.youtube: true.
- Music folders still empty (assets/music/<mood>/).

## Flow prompt lessons (Flow chat, 2026-10-24)
Learned from a manual Flow session; now in story.py / images.py / imagepack.py / clippack.py / prompts.py:
- Every dialogue line is a complete sentence inside its own clip (never split across clips); max 2 lines/scene;
  clip prompts say "speak EVERY line in full" + tone from the scene emotion (Flow dropped half a line).
- Never put the word "subtitles" in an image prompt as a layout hint: models draw text/speech bubbles. AVOID lists
  speech/thought bubbles explicitly.
- Physical staging: inside rooftop railings, cinema seats facing the screen, no screens/posters behind characters
  unless needed; over-the-shoulder shot when a character looks AT something (moon through a chalni).
- Recurring props (bike, thali…): story JSON `props` {key: look} + scene `props` keys → prop images in the
  Image Pack (after locations; old stories without props keep their numbering) and in every prompt.
- Romance max = forehead kiss / arm around the shoulder; `soften()` rewrites lip kisses.
- Ritual/multi-step actions in video_prompt as ordered steps (max 3).
- No Flow background music: music is added in editing (music_mood).
- 2026-10-25: reels ≥ 60 s — `story.scenes_per_part: 9` (9×8 s ≈ 72 s raw) + `story.min_seconds: 60`; editor prompt
  says ≥ 60 s and `editor._keep_min_length` undoes speed-ups/trims if the EDL comes out shorter. Old 6-scene stories
  stay ~45 s (their clips are fixed).
- Each dialogue line has `delivery` (acting direction); `prompts.say()` renders `Name (delivery): "line"` + `TIMING`
  (1 s lead-in, pause between lines, done by 7 s). Story prompt has an "easy to understand" block (names early,
  recap, set up twists, Narrator bridges time jumps, ≤ 4 speakers/part).
- **Dedupe (2026-10-25):** `dedupe.signature` = frames at 1.5/4/6.5/9 s; duplicate only if EVERY frame differs < 4.0
  (per-frame max). Flow clips from the same start image scored ~10 and the old 2-frame mean (< 8) dropped instant clip 5
  as "copy of clip 3". Re-encoded same clip ≈ 0.3. Old stored 2-frame signatures still compare (common prefix).

## 3D News Short module (2026-11-29, user request) — `pipeline/shorts/`, `video3d/`
US YouTube Shorts channel: roz latest US news → ~100–120 sec funny 3D story (round-white-head stick characters),
English, word-by-word captions. **Visuals = code** (Remotion 4.0.547 + React Three Fiber + three), no image/video AI.
Video Telegram par aati hai (title/description/tags ke saath); YouTube upload user khud karta hai.
- Flow (`flow.py`): `shorts.script_time` 15:00 → tick mein `writer.research` (Gemini + Google Search; search ka free
  quota khatam ho to **RSS fallback**: NPR/BBC/TechCrunch/NASA feeds → Gemini ek story chunta hai → article text se hi
  facts) → `writer.write_script` (JSON scenes, sirf library ke objects; naye objects `new_objects` + `fallback`).
  Missing object → Telegram par Claude prompt `.txt` (`library.prompt_text`); user Claude se code banwa ke **usi
  message ko reply** karke .tsx/.zip bhejta hai → `video3d/src/objects_pending/<name>/vN.tsx` → runner checks
  (rules + esbuild syntax + real still render) → previews + ✅ Save / ❌ Reject → ✅ = `library.approve` → objects/.
  `render_time` 17:45 (tick 17:47) → runner: voice + render → Telegram (~18:35 on public 4-core runner). Missing objects us waqt tak na aaye → fallback.
- Runner = `.github/workflows/shorts.yml` (`python -m pipeline shorts`), tick.yml commit ke baad marker
  `work/shorts_dispatch` se dispatch. State: `state/shorts/tick.json` + `scripts/<date>.json` (tick),
  `state/shorts/run.json` (runner). tick.yml ab `video3d/src/objects*` + `video3d/library.json` bhi commit karta hai.
- Library: `video3d/library.json` + auto `src/objects/registry.ts` (`library.sync()`); **76 objects / 86 designs**
  (33 sets, 34 props, 9 heroes). Cinematic sets from reference #2: night_street×2, back_alley, arcade_hall×2,
  shop_counter, kiosk_window, hallway; props vending_machine, cat, bucket, tokens, a_frame_sign, cash_register,
  crates_bottles, game_machine, security_camera, stack_documents. 2026-11-29 "training": Gemini read 127 real headlines (RSS, 7 days) → needs list
  (`sandbox/train/needs.json`) → 40 new objects built (courtroom×2, capitol_building×2, school×2, hospital×2,
  supermarket×2, asteroid×2, conference_room, bank, server_room, factory, weather_center, farm, beach, ocean,
  flooded_street, forest_fire, snowy_town, moon_surface, stadium, airport_tarmac, parade_route, ballot_box,
  voting_booth, blackboard, microphone, briefcase, medicine, shopping_cart, gas_pump, drone, trophy, dog, luggage,
  oil_barrel, dining_table, police_car, tornado, semi_truck, cargo_ship, parade_balloon) + aliases in `library.py`.
  Check looks: `tools/shorts_preview.py OUT names…|--all` (square stills + sheet). Side slots ±1.2 (9:16 frame narrow).
  Kit = `src/kit/index.tsx` (world rules in its header), character = `src/characters/Person.tsx`.
- Characters: Person has outfit (suit/labcoat/robe/scrubs/overalls/hiviz/apron/uniform/hoodie/camo/dress/spacesuit),
  hold (clipboard/mic/briefcase/gavel/phone/sign/ballot/cane/flag/laptop…), size (kid/adult/big), more hats/hair.
  **41 role presets** in `video3d/characters.json` (anchor, politician, judge, doctor, astronaut, police, farmer, kid,
  grandma…); Gemini cast = `{"preset": "judge", "tag": "...", "body": "#hex"}` (writer merges). Lineup check
  composition `Lineup` (`--props '{"start":0}'`).
- Voice (`voice.py`): ELEVENLABS_API_KEY ho to ElevenLabs (timestamps) → edge-tts `en-US-AndrewNeural` (local; Actions
  par blocked) → Gemini TTS `Puck` + faster-whisper word alignment (`requirements-shorts.txt`; py3.14 par `av` build
  nahi hota → local test ke liye `.venv312`). Fallback: text-length estimate.
- Commands: /short /shorttopic /shortredo /shortrender /objects /object /shortstatus. `PIPELINE_NO_SHORTS=1` (tests).
- Gemini fixes (shared `gemini.py`): client timeout 180 s; timeout/504 → agla model; `quota=` tag taaki search ka 429
  normal calls ko skip na karaye. 2026-11-29: gemini-flash-latest 503/hang, search grounding quota 429 on all models.
- Measured (Mac): 86 sec short = 7.7 min render, 27 MB. Actions (swangle CPU) abhi measure nahi — 2000 free
  min/mahina, story ~600–900 use; zyada lage to `shorts.render_scale: 0.6667`.
- Test videos Telegram par bheji 2026-11-29 (Riemann, elevators, California ×2, Africa sinking cities). Pushed to main.

### Reference-video learnings (2026-11-29, user ne 2 reference shorts diye — "astronaut flush", "Japan pachinko")
- `writer.STYLE_GUIDE`: paradox hook ("X is illegal, yet…"), **second-person POV** (cast key "you" = hero in most
  shots), journey through 3–6 locations → hidden-mechanism reveal (~70%) → visual punchline (sign/stat), ~3.2 words/s.
- Scenes are now SHOTS (4–11 words, 1.5–3 s; n = seconds/3.2…/2.2), 3–6 shots per location with camera grammar:
  establish (wide/corridor/street_low/dolly) → medium → close_up/over_shoulder → extreme_close_up reaction;
  walk + follow between places. `focus` = character index the camera frames (`Scene3D.CameraRig`, target-aware).
- Look: CSS contrast/saturate grade + vignette (stronger for night/alarm/space) in `Short.tsx`; walking characters
  turn toward walk direction. One random design per object per video (`render.pick_designs`, seeded by run id).
- edge-tts rate +16% (~3.7 w/s measured). faster-whisper: audio decoded via ffmpeg → numpy (its `av` decoder breaks
  with new av versions: `open() got an unexpected keyword argument 'metadata_errors'`).

### Framing + quality fixes (2026-11-29, user feedback "character bahut bada, background nahi dikhta")
- Default camera (0,2.9,12.5)→(0,2.6,-1): character lower-middle, ~half frame background. medium = rule of thirds
  (character to one side), close_up/over_shoulder pulled back. `render.build_props` caps close shots (close_up,
  extreme_close_up, medium, over_shoulder) to ~25% and never 2 in a row → replaced by wide variants; stat cards
  max 7, ≥4 shots apart. Writer: ≥70% shots must show the whole set; close-ups only for big reactions (max 3).
- Writer rejects scripts shorter than 80% of target words / 85% of target shots (Gemini wrote 163 words once).
- RSS research: already-covered stories removed in code (5-letter stem overlap ≥2 with `history`) — Gemini ignored
  the "done" list and picked the same California story twice.
- Known nit: lab set screen always shows sub-line "RESULTS 99.7% MATCH".

### Live infra fixes (2026-11-29 evening)
- **Why the pipeline stopped on 2026-11-19:** cron-job.org's GitHub fine-grained PAT ("pokopeai-cronn") expired →
  dispatch HTTP error → cron-job.org auto-disabled the job (history was empty — "Save responses" was off).
  User made a new PAT (Actions read/write, only this repo, expires 2027-11-28), updated the Authorization header,
  re-enabled, test run 204. (User pasted the token in chat once → advised to regenerate it.)
- **Gemini 404 on GitHub:** `models/gemini-flash-latest is not found for API version v1` — fresh installs of
  google-genai default to API v1, where `-latest` aliases don't exist (local 2.31.0 worked). Fix: every client via
  `gemini.make_client()` with `api_version="v1beta"` (story, tts, images, editor, clippack, gemini) +
  `google-genai==2.31.0` pinned in requirements.txt. The 2026-11-29 15:18Z tick failed on this (news script +
  pokopeai ideas); next tick should work.

### First live run + repo public (2026-11-29 night)
- Manual ticks 15:27Z/15:30Z: 1st failed (writer rejected 250/225-word scripts → now keeps the longest attempt),
  2nd OK → shorts.yml run 46279445054: **video sent**, 116.9 s, voice `gemini+whisper` (GitHub path works),
  voice+render **90.7 min on the private 2-core runner** — too slow / too many Actions minutes.
- User decided: **repo made PUBLIC** (unlimited Actions minutes + 4-core/16 GB standard runners for public repos).
  Before that, full history scanned: no secrets (keys are GitHub Secrets). Public now: code, stories/state, CLAUDE.md
  (emails gomechg@gmail.com + tech.claude@gomechanic.in in tools/*), and the 2 GitHub Releases used as media storage
  (Diwali story clips, instant videos). User said keep the emails.
- `render_time` 17:45. `render._render_streaming` prints progress every 10% to the Actions log; flow logs voice time.

### Daily categories (2026-11-29)
- `shorts.categories` rotation by weekday: Mon tech, Tue sports, Wed entertainment, Thu money, Fri science, Sat weird,
  Sun health (`flow.category_for`). `/shortcat <cat>` forces the next one; `/shorttopic` overrides both.
- `writer.CATEGORY_FEEDS` (BBC sport, CBS Sports, Variety, Hollywood Reporter, BBC business, NPR, Space.com,
  ScienceDaily, The Verge [Atom], TechCrunch…; ESPN + UPI odd-news feeds were broken) — category feeds ranked first,
  `_general` as backup; Google-Search path also gets the category. Day state stores `category`.

### Sports/entertainment objects + branding (2026-11-29)
- +10 objects (86 objects / 96 designs): red_carpet, movie_theater, concert_stage, basketball_court, football_field,
  tv_set_studio, film_camera, popcorn, clapperboard, sports_ball_set (+ aliases).
- YouTube channel **Newsbit Toons** (@NewsbitToons, US). Brand stills = Remotion comps `Logo` (800²) and `Banner`
  (2560×1440, text inside the 1546×423 safe area) in `video3d/src/Brand.tsx`; rendered to ~/Downloads/NewsbitToons/
  (logo.png, banner.png, description.txt). Re-render: `npx remotion still Logo|Banner out.png --frame=0`.

## 2026-12-03 — Newsbit Toons video review fixes
- Presets: `ceo` (spiky hair + sunglasses = "horns + bandit mask") fixed; `everyday_person` no longer holds a phone; new presets elder_investor / elder_leader / tech_exec / business_woman.
- writer.py: new `tone` (light/serious/somber) + `real` cast flag; `_apply_tone`, `_distinct_cast`, `_fix_relevance` guards; prompt rules for public figures, props relevance, short sign text.
- kit: `FrameFit` slides/shrinks Screen/Label into the 9:16 safe area. Short.tsx: captions moved to upper-middle band (clear of name tags + Shorts UI).
- Audio: pipeline/shorts/sfx.py (procedural whoosh/pop/ka-ching/crowd/siren + synthetic BGM); config shorts.sfx / bgm_synth / sfx_volume.
- New objects: auditorium, fast_food_counter, burger, soda_cup. living_room / stadium default board text neutralised.
- NOT render-tested in the sandbox: run `npx remotion still` previews for the 4 new objects and one full short before relying on it.

## 2026-12-05 — Explainer style (Zack D. Films–type) + user-made voice + Gemini-made objects
- `shorts.style: explainer` (default). Script 130–150 words / ~55 s: shocking 3-second hook → short story → real science/logic. `shorts.style: news` = old US-news flow.
- Morning flow: `script_time` 06:00 → Telegram gets the voiceover text (+ .txt, `/voiceover` resends). User makes the audio in ElevenLabs and uploads it (voice / audio / mp3 / wav / m4a) → `flow.handle_audio` → render. Whisper (faster-whisper) aligns script words to the uploaded audio. No audio by 11:00 → one reminder; `/shortrender` = bot TTS voice.
- EVERY video gets NEW 3D objects: writer demands `min_new_objects` (3, ≥ 1 set); declared names that clash with the library are renamed `name_MMDD` (`_clean(fresh=True)`). `objgen.py` (runner) lets Gemini write the .tsx, validates with a real Remotion still, feeds errors back (3 tries), auto-approves into `video3d/src/objects` (shorts.yml now commits `video3d/library.json` + `video3d/src/objects`). Failed ones fall back to `fallback`.
- Captions 1–2 words (Short.tsx `toChunks`); sfx.py adds hook impact, radio crackle, footsteps, "suspense" BGM.
- NOT render-tested in the sandbox: run one full explainer end-to-end (script → objects → audio → render) before trusting it.

### 2026-12-05 (update) — video objects are TEMPORARY
- Overrides the note above: Gemini writes the video's objects at RENDER time (`flow.render_day` → `objgen.ensure_objects`), the render uses them, then `objgen.cleanup` deletes them (folders + library.json/registry.ts). Nothing per-video is stored or committed; shorts.yml commits only `state/shorts/run.json` and resets `video3d/` before the state commit.
- Script rules: ALL sets/props/heroes are new (≥ `min_new_objects` = 4, ≥ 2 sets); library names are only `fallback`s. `_clean(fresh=True)` skips the library set-swap guard.
- The early "generate right after the script" stage was removed (objects can't persist between runs now). Cost: object generation (+ one Remotion bundle per object) happens inside the render run — keep `timeout-minutes` ≥ 120.

### 2026-12-05 (update 2) — 60 s video + Gemini story photos
- Video is exactly 60.0 s: script 150–162 words; the user's ElevenLabs audio is sped up/down with ffmpeg `atempo` (pitch kept, ±12 %) so audio + `render.TAIL` (0.7 s) = `shorts.fit_seconds` (60) — `flow._fit_length`. Outside the tolerance → warning, audio used as is.
- Photos: writer adds `photo` prompts (4–6 shots, never back-to-back, no faces/text); `photos.py` asks Gemini (`models.gemini_image`, 4:3) at render time, fallback Cloudflare FLUX, else no photo. Shown as a polaroid `PhotoCard` at the top of the shot (Short.tsx); the shot's stat card is dropped. Photos are not stored anywhere. Captions moved to the ~41 % band (below the card, above the characters).

### 2026-12-06 — "audio bheji par video nahi aayi" hardening
- objgen now works in ROUNDS: Gemini writes all open objects in parallel → `render.validate_many` (ONE Remotion bundle for all objects, was one per object per attempt) → failures retry with their error. `object_gen.max_minutes` (25) caps it. Telegram gets progress messages (🎬 job started, 🧩 objects, 📷 photos) so a silent run is visible.
- shorts.yml: `timeout-minutes: 300` and a `failure() || cancelled()` step that sends a Telegram message (a timed-out job used to end without any message).
- NOTE: tick.yml runs only 8:47 AM–8:47 PM IST (cron-job.org). Telegram messages (audio too) are read at the next tick; script_time is therefore 08:00. To process an audio immediately: Actions → story-pipeline → Run workflow.

### 2026-12-06 — 122 s audio for a 60 s short
- Real incident: audio was 122 s (script too long) → render job (objects + 3660 frames) hit the 120 min limit silently; re-dispatched every 100 min. Fixes: writer shortens scripts > words_max+8 (SHORTEN_PROMPT, 2×); `handle_audio` does NOT render an audio outside `fit_tolerance` — it asks (redo script / new audio / `/shortrender` to use as is); `/shortredo` now also works on failed/stuck days (not while a render <130 min old is running).
- Historic Actions render times (run.json): 98–121 s videos took 35–90 min → a 60 s video ≈ 20–45 min.
- 2026-12-06 bug: run_all rendered the OLDEST render_requested day first (yesterday's stuck 122 s audio) before today's. Now newest-first, and a day whose `requested_at` is > 20 h old is marked failed ("stale") and skipped.

### 2026-12-06 — reference style: flat 2D characters in a stylised-realistic 3D world
- Reference video analysed ("The Instinct That Makes You Crash"): flat 2D cartoon characters (outline, drawn faces) in a realistic 3D world, ONE main location shown from many angles, 20–26 shots of 2–3 s with a different camera every shot, 1-word captions at ~70 % height, action hook at 0 s.
- `shorts.character_style: flat` → props.flat → `Person flat`: unlit materials + inverted-hull ink outline (kit `FlatCtx`/`Outlined`, only on pieces ≥ 0.18 units), camera-facing sprite. Sets/props stay normal 3D.
- kit world blocks for Gemini-written sets: Tree, Road, Grass, Cloud, Car, Fence, Sky(top,mid,bottom), Lights moods sunset/storm (documented in library.PROMPT_TEMPLATE; style rule now "stylised-realistic, 60–250 meshes").
- Captions: one word, bold white + black outline at ~59–81 % band (Short.tsx). Writer: WORLD + CAMERA & CUTS rules, 20–26 shots.
- Verified in the sandbox with a real Remotion still (Chromium from @sparticuz/chromium + `--gl=swangle`): `npx remotion still src/index.ts Short out.png --props=p.json --browser-executable=/tmp/chromium --gl=swangle`.
- ObjectPreview shows default text "BREAKING NEWS" on screens — that is the preview's default, not Gemini's choice.

### 2026-12-06 (3) — objects overlapping, camera, story-specific characters
- Runtime guards (kit): `FitBox` shrinks every prop/hero into its slot footprint (FOOT in Scene3D) and sits it on the ground; `ClearZone` hides any piece of a set standing in the character/prop zone (x ±2.6, z −1.4…3.4); two props can never share a slot; left/right prop slots are now BEHIND the characters (z −1.0).
- Gemini object loop (objgen): rounds → all objects in one bundle → Gemini VISION review of the preview (`review`, score < `min_score` → another round with the critique; best earlier version used if later tries break). ObjectPreview now = production view (flat characters, camera 0,2.9,12.5, guards).
- Camera: new moves crane_up / whip_pan / drone / orbit_close, hand-held drift on every move, `scene.target` (camera leans toward the prop slot the sentence is about). Cut transitions (Short.tsx `SceneWrap`): zoom-punch + flash, every 3rd cut a whip.
- Writer: story-specific characters (hat/outfit/outfitColor/hold overrides on a preset), "show what you say", explainer camera grammar replaces the news-style one.
- Renders verified in the sandbox with real Remotion stills (see 2026-12-06 note for the command).

## 2026-12-13 — Story QA repetition repair
- `story_quality.repair_prompt` now requires a concrete fix for every critic issue, removes repeated facts/verification beats instead of paraphrasing them, and reuses freed scenes for distinct supported story beats.
- `shorts.story_quality.attempts: 3` allows an initial draft plus up to two focused repair rounds.
- Follow-up pacing fix after a live record-story failure: prompt forbids adjacent title/name variations and requires record setting + result to stay in one scene. Repair output now explicitly requires strict JSON; regression test verifies these instructions are included.
- Wikipedia fallback research now rejects facts mixed across unrelated articles and its deterministic fallback selects facts from one article only; explainer prompt enforces one through-line.
- 2026-12-14 follow-up after the mixed-topic checkpoint persisted: `script_checkpoint` version bumped so stale research/drafts are discarded; story critics/repairs use the reserved final-QA request budget rather than exhausting the general pool.
- Structural script repair now explicitly targets word/scene/hook limits, checkpoints each candidate for retry on the next tick, and sends repair attempts through the reserved QA budget.
- Optional scene direction accepts either the documented `{scenes: [...]}` object or a top-level scene array; if direction remains invalid after retry, keep the already QA-approved camera/mood and record an explicit unavailable status instead of discarding the script.

## 2026-12-14 — Object-generation budget blocker
- Latest `news-short` failed because the shared Gemini counter reached 30/30 general requests before any of five render-time objects could be generated; the object LLM route is configured to Gemini (not OpenRouter).
- Daily request budget is now 55 by default: 30 general, 15 reserved for object generation, and 10 reserved for final QA. The same allocation is configured in tick and shorts workflows; repo variables can override each limit.
- Object source generation is serialized so a quota-exhausted model is marked before the next object starts; compiler repair prompts spell out the common prop types and supported palette. Visual QA batches up to five generated designs into one Gemini vision request, preserving per-design verdicts while leaving budget for retries and final video QA. Missing or malformed verdicts still fail closed.
- 2026-12-14 live test retry: reset only the internal object-generation counter (general=21 and final_qa=9 preserved) and set today's failed render back to retry; this does not reset Google's upstream quota.
- 2026-12-14 object fallback fix: render now substitutes failed generated objects before verifying the final scene assets (previous order rejected the original missing names before the fallback path ran). Fallbacks must be approved assets of the matching kind; absent/incompatible set fallbacks become a plain background and props are skipped. Object prompts now use typed kit components only, require fewer purposeful pieces, and use lower-temperature generation; old object-code cache entries are invalidated.

## 2026-12-14 — Fresh-only explainer test
- Explainer scenes may use only objects generated for that video. Existing library assets referenced in a script are renamed to new generation requests or blocked at render time; failed objects do not fall back to library assets.
- Generated object source is not cached or restored between runs; temporary generated assets are still cleaned up after rendering. The Actions object-cache restore/save steps are removed.
- Temporarily disabled only Gemini's object visual scoring so the generated scene assets can be inspected. TypeScript/syntax and real Remotion still-render validation remain, as does final video technical + visual QA. Revisit object visual scoring after reviewing the test video.
- Run #34 confirmed object scoring was skipped; only deep_space_void and physics_observatory passed compiler/render checks. event_horizon_sphere, spacetime_grid_table, and astronaut_hud_gauge still had TypeScript boolean-vs-number errors after two attempts, so fresh-only blocked the render without fallback and final video QA did not run. The temporary Gemini budget cap was restored after the run.
