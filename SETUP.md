# AI Story Pipeline — Setup Guide

Roz 1 reel. Har 7 din mein ek nayi 7-part story. Tumhara kaam roz sirf ~15 min ka hai: Kling mein clips banana.

```
Har ghante GitHub Actions → python -m pipeline tick
  ├─ Story khatam hone wali hai?  → Gemini nayi 7-part story likhta hai → Telegram par approval
  ├─ 09:00  → aaj ke scenes ki images + Kling prompts Telegram par
  ├─ Tum clips reply karte ho      → bot save karta hai
  ├─ Saari clips / 17:00          → reel assemble (voice + captions + music) → preview
  └─ 19:00  → Instagram + Facebook + YouTube par post
```

Saare time `config.yaml` mein badal sakte ho.

---

## 1. Telegram bot (5 min)
1. Telegram mein **@BotFather** kholo → `/newbot` → naam do → **token** milega
2. Apne naye bot ko `/start` bhejo
3. Chat id nikalo:
   ```bash
   TELEGRAM_BOT_TOKEN=<token> .venv/bin/python tools/telegram_chat_id.py
   ```

## 2. Gemini API key (2 min)
[aistudio.google.com](https://aistudio.google.com) → **Get API key** → `GEMINI_API_KEY`.
Story `gemini-flash-latest` likhta hai (hamesha latest Flash model).

## 3. Images — Cloudflare Workers AI (free, 3 min)
Cloudflare dashboard → **AI → Workers AI → Use REST API** → "Create a Workers AI API Token".
`CLOUDFLARE_ACCOUNT_ID` aur `CLOUDFLARE_API_TOKEN` copy karo. Free quota: 10,000 neurons/din.

> Images **FLUX.2 Klein** se banti hain: seedha 9:16, aur har character ki `characters/<naam>/ref_front.png`
> reference image saath jaati hai, isliye character har scene mein same dikhta hai. Reference image na ho to
> pipeline pehli baar khud bana ke repo mein save kar degi, pasand na aaye to `/setchar` se badal do.
> Free quota khatam ho jaye (Workers Free plan) to us din images fail hongi, charge nahi lagega.

## 4. Instagram + Facebook (20 min, ek baar)
1. Instagram account → Settings → **Professional account (Creator/Business)** → kisi **Facebook Page** se link karo
2. [developers.facebook.com](https://developers.facebook.com) → **Create App** → type **Business**
   → products: **Instagram** (API setup with Facebook Login) + **Facebook Login for Business**
3. **Graph API Explorer** kholo → apna app chuno → *User Token* lo, ye permissions tick karke:
   `pages_show_list, pages_read_engagement, pages_manage_posts, instagram_basic,
   instagram_content_publish, instagram_manage_comments, business_management`
4. Explorer ke ⓘ → **Open in Access Token Tool** → **Extend Access Token** (long-lived user token)
5. Explorer mein us long-lived token se `GET /me/accounts` chalao → apne page ka
   `access_token` = **META_PAGE_ACCESS_TOKEN** (ye expire nahi hota), `id` = **FACEBOOK_PAGE_ID**
6. `GET /<FACEBOOK_PAGE_ID>?fields=instagram_business_account` → `id` = **INSTAGRAM_USER_ID**

App "Development" mode mein hi rehne do. Apne khud ke page/account par post karne ke liye App Review nahi chahiye.

## 5. YouTube (15 min, ek baar)
1. [console.cloud.google.com](https://console.cloud.google.com) → naya project → **YouTube Data API v3** enable
2. **OAuth consent screen** → External → apna email test user mein daalo → phir **Publish App (In production)**.
   ⚠️ "Testing" mode mein token 7 din mein expire ho jata hai.
3. **Credentials → Create OAuth client ID → Desktop app** → JSON download karo
4. ```bash
   .venv/bin/python tools/youtube_auth.py ~/Downloads/client_secret_xxx.json
   ```
   Teen values print hongi: `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN`
5. **Audit (ek baar):** jab tak Google audit pass nahi karta, API se upload hui har video
   **"Locked as private"** ho jaati hai, aur use baad mein public nahi kar sakte.
   "YouTube API Services – Audit and Quota Extension Form" bharo (1–3 hafte).
   Tab tak `config.yaml` mein `youtube: false` rehne do. Bot roz final reel ke saath YouTube ka
   title, description aur tags Telegram par bhejega, use YouTube app se manually upload kar dena (~1 min).
   Audit pass hone ke baad `youtube: true` kar do, phir sab automatic.

## 6. GitHub par daalo (10 min)
1. GitHub par **private** repo banao (jaise `ai-story-pipeline`)
2. ```bash
   cd ~/Developer/ai-story-pipeline
   git add -A && git commit -m "init"
   git remote add origin https://github.com/<username>/ai-story-pipeline.git
   git push -u origin main
   ```
3. Repo → **Settings → Secrets and variables → Actions → New repository secret**: `.env.example` ki har key daalo
4. **Actions** tab → workflow enable karo → **Run workflow** dabao (pehla test)

Pehle run mein bot Telegram par story bhejega. Usse aage sab schedule par chalega.

## 7. Music (optional)
`assets/music/` ke 4 folders (`emotional`, `tense`, `happy`, `action`) mein copyright-free `.mp3` daalo (YouTube Studio → Audio Library ya pixabay.com/music). Gemini har part ka mood batata hai, usi folder se track lagega.
⚠️ Bollywood ya trending gaane mat daalna, copyright strike aa sakti hai.

---

## Roz ka kaam (tumhara)
1. 9 baje Telegram par 6 scenes aayenge (image + 🎥 prompt)
2. Image save karo → Kling/Hailuo → Image to Video → prompt paste (tap = copy) → 9:16, 5s
3. Video download karke **scene wale message ko reply** karke bot ko bhejo
4. Bot preview bhejega → 7 baje auto post

Kisi din saari clips nahi bheji to us din **post nahi hoga**. Part agle din jayega aur poori story 1 din aage khisak jayegi, isliye series ka order nahi tootega. Jo clips bhej di thi wo save rehti hain.

Clip 20 MB se badi ho to normal "video" ki tarah bhejo (file ki tarah nahi), Telegram khud compress kar dega.

## Bot commands
| Command | Kaam |
|---|---|
| `/status` | aaj ki progress |
| `/ok` · `/redo <feedback>` | agli story approve / dobara likho |
| `/theme <text>` · `/cast shera tiger` | agli story ka theme / cast |
| photo + caption `/setchar shera` | reference image badlo (repo mein commit hogi) |
| photo + caption `/setchar lomdi Fox with red fur, black suit…` | naya character |
| `/redoscene 3` | aaj ka scene 3 dobara |
| `/skip` | aaj post mat karo, part kal jayega |
| `/postnow` | abhi post karo (missing clips ki jagah image-motion) |

## Characters badalna (git se)
```
characters/<naam>/character.yaml   ← name, look (English), personality, voice, pitch
characters/<naam>/ref_front.png    ← reference image (gemini mode mein use hoti hai)
```
Edit karke `git push` karo, agli story se lag jayega.
Hindi voices: `hi-IN-MadhurNeural` (male), `hi-IN-SwaraNeural` (female). Same voice ko alag banane ke liye `pitch: "-10Hz"` / `"+8Hz"`.

## Local test
```bash
.venv/bin/python -m pipeline demo          # bina keys ke sample reel → work/demo.mp4
.venv/bin/python -m tests.test_tick_sim    # poore hafte ka offline simulation
.venv/bin/python -m pipeline tick          # .env bhar ke asli run
```

## GitHub free limits
Private repo ko 2,000 Actions minutes/mahina free milte hain. Ye workflow din mein 13 baar chalta hai (~600–900 min/mahina), isliye limit mein rahega.
