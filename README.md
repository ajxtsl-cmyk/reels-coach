# Antzy

Phone-first social manager and coach for short video (Instagram, Facebook, TikTok, YouTube), for Malaysian small businesses. Bahasa Melayu, English and 中文.

Live: https://ajxtsl-cmyk.github.io/reels-coach/ · older single-page coach: [/classic/](https://ajxtsl-cmyk.github.io/reels-coach/classic/)

## What it does (v1)
- Sign up / log in (Supabase Auth, email + password), one brand per account. Without an account, **Try with sample data** runs fully in the browser.
- Upload a video once → video checks → per-network captions (BM / EN / 中文, AI or template drafts, opening check) → per-network options → **Approve** → posts now or at the chosen time. Nothing is posted without approval; pausing auto-post holds everything.
- Planner (week / month, drag kit ideas onto days), Queue (retry, skip, hold), Insights per post and per network, remake list.
- Coach: hook lab, video kit builder (hooks × content × CTA, 5 brands from the video kit), Top 5 trending (Day / Week / Month, format filter, **Remix this** → original remake brief). Trending shows title, numbers, thumbnail and link only; Antzy never downloads or re-posts anyone's video.
- Billing in ringgit through Stripe (test mode; prices not set yet).

What needs real credentials, and how to get them: **[SETUP.md](SETUP.md)**. Until then each network runs in a labelled *sandbox* that simulates posting.

## Layout
| Path | |
| --- | --- |
| `index.html`, `js/antzy/`, `css/antzy.css` | the app (ES modules, no build step) |
| `supabase/migrations/` | schema, RLS, storage, scheduler |
| `supabase/functions/api`, `worker`, `_shared` | Edge Functions (Deno) — see [BACKEND.md](BACKEND.md) |
| `classic/`, `js/app.js`, `data/` | the earlier coach app |
| `scripts/` | i18n build, video-kit parser, function bundler |
| `tests/` | e2e (Playwright), backend + RLS (Node), unit (Deno) |

## Run and test
```bash
python3 -m http.server 18931            # open http://127.0.0.1:18931/
python3 scripts/build-i18n.py           # after changing UI text (fails on missing BM/ZH keys)
cd supabase/functions && deno test -A tests/          # unit
cd tests && npm ci && ANTZY_ENV=… node --test --test-concurrency=1 backend/  # RLS + sandbox flow (one file at a time: they share test users)
ANTZY_ENV=… python3 tests/e2e/antzy_e2e.py              # browser e2e (needs the local server)
```
`ANTZY_ENV` points to a file (kept outside the repo) holding test-user logins; the backend tests need the service-role key there too.
