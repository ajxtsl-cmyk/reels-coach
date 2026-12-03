# Antzy

A phone-first social manager and coach for short video, built on the method of *The Viral Reels Playbook — 2026 Edition* (Buzzfy Research, 2026): **Hold them. Get sent. Repeat.** Summaries are in our own words, for personal use; not affiliated with Buzzfy.

**Works today (no backend, data in `localStorage`)**
- Hook Lab, opening checker, draft score, 60-second checklist, fix-it order, reel scorecard
- Composer for Instagram, TikTok, Facebook and YouTube (per-platform caption, YouTube title, limits and tips, schedule or post-now) → queue → `queue.json`
- Unified calendar and queue; analytics and library filterable by platform
- Hot streak (48 h), Second life (repost / Trial Reel), 30-day plan, playbook reader and case files
- **Remix Lab**: paste a viral video's link (reference only) plus its transcript/caption → breakdown (hook family, beats, pacing, format, caption, share trigger) → an **original** remake brief → **Make the video**: scenes, voiceover, on-screen text and timing exported as `antzy.video-brief` JSON/text. It never downloads or copies other people's videos, and warns if wording repeats the source.
- Metricool data layer: `data/metricool.json` (see `METRICOOL.md`); otherwise clearly labelled sample data
- Billing, Help center, Settings: UI only; payments and connecting accounts are marked *coming soon*

**Coming soon (needs a backend, see `BACKEND.md`)**: connecting accounts, direct publishing, AI video analysis, video generation (HeyGen / Higgsfield), billing.

Run locally: `python3 -m http.server` and open `index.html`.
