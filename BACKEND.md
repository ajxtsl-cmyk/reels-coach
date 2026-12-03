# Antzy backend

Supabase project `antzy` (ref `witiqhvwneakocpvbqyo`, Free plan). Credentials and reviews: see [SETUP.md](SETUP.md).

## Data (supabase/migrations)
- `0001_core` — brands (one per owner), settings, connections (tokens encrypted with AES-GCM, key in Vault), videos, post groups, posts (one per network), post metrics, remakes, kits, trending runs/items, plans, subscriptions, notifications, usage.
- `0002_security` — RLS on every public table (owner-only; trending and plans read-only), sign-up trigger, private `videos` storage bucket (50 MB, video types, owner folder).
- `0003_worker` — `srv_*` RPCs for the service role only (claim due posts with `for update skip locked`, config lookup from Vault).
- `0004_cron` — pg_cron + pg_net jobs: publish every minute, insights 03:00 MYT, trending every 6 h, cleanup 03:30 MYT.
- `0005_retry`, `0006_hardening`, `0007_pause` — re-approve resets retries, fixed `search_path`, pause holds approved posts.

Guards in the database: a post can only move to `approved` by its owner, status changes after approval are worker-only, and posted rows can't be deleted.

## Functions
- **api** (`/functions/v1/api/...`, checks the user's JWT itself): `status`, `connect/start|callback|sandbox`, `disconnect`, `captions/draft`, `publish/kick`, `insights/refresh`, `billing/checkout|portal`, `stripe/webhook` (signature-checked), `account/delete`.
- **worker** (called by pg_cron with `x-antzy-cron` = Vault `ANTZY_CRON_SECRET`; 403 otherwise): `publish`, `insights`, `trending`, `cleanup`.
- **Adapters** (`_shared/adapters`): Instagram (Instagram Login, reels + trial reels), Facebook Pages reels, TikTok Direct Post (creator info, privacy, SELF_ONLY until audited), YouTube resumable upload + Analytics, and `sandbox` (simulated, labelled). Errors map to `needs_reconnect` (expired login) or `held` (limit / setup), never silent failure.
- Limits per network (`_shared/limits.js`, shared with the browser): length, size, daily cap, 30-minute gap, YouTube app-wide upload cap.

## Deploy
```bash
scripts/bundle-functions.sh        # → single-file bundles (deno bundle)
```
Deploy the bundles as `api` and `worker` with `verify_jwt = false` (Supabase dashboard, CLI `supabase functions deploy --no-verify-jwt`, or MCP). Apply migrations in order.

## Not in v1
Several brands / team roles (Studio plan), AI video analysis of the user's own uploads, video generation (HeyGen / Higgsfield) from the remake brief, LinkedIn / Bluesky.
