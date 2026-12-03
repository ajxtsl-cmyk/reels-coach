# Antzy backend plan (not built yet)

Today everything runs in the browser. These parts need a server and are shown as **coming soon**:

1. **Account connections** (Instagram, TikTok, Facebook, YouTube; LinkedIn and Bluesky later): official OAuth flows, tokens kept server side, never in the page.
2. **Publishing**: read approved entries from the queue (`queue.json` schema v2), post per platform with its own caption/title, write back `queue-status.json` entries. Metricool stays an option for scheduling.
3. **Analytics sync**: write `data/metricool.json` (or call platform APIs) on a schedule.
4. **Media upload**: store the video the user picks in the Composer and return a public `mediaUrl`.
5. **Remix Lab, server side**
   - Transcribe a video the **user supplies or owns the rights to** (speech to text), detect cuts, read on-screen text, measure pacing and hook timing.
   - Feed that to the same rule-based breakdown the app already runs on pasted text.
   - No downloading, scraping or re-posting of other people's videos. Links are references only.
6. **Make the video** (Remix Lab step 3): the app already exports `antzy.video-brief` v1 JSON (scenes, voiceover, on-screen text, durations, caption). The backend would send it to a video generator (HeyGen and/or Higgsfield), poll for the render, and return a file URL for the Composer. `generation.status` moves from `not_requested` → `queued` → `rendering` → `ready` / `failed`.
7. Billing, promo codes and invoices (UI preview only today).

Principles: user data stays theirs, originality checks stay on (the brief warns when 6+ words in a row match a pasted source), and nothing posts without the user approving it.
