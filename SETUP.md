# Antzy v1 — setup checklist for the owner

Everything below needs an account, a developer app or a review that only the owner (Jax) can create.
Until a step is done, that part of Antzy runs in **sandbox / dry-run** mode and says so on screen.
**Never paste a secret into the repo, a chat or a ticket.** Secrets go in one of two places:

* **Supabase Dashboard → Project `antzy` → Edge Functions → Secrets** (environment variables), or
* **Supabase Vault** (Dashboard → Project Settings → Vault, or SQL `select vault.create_secret('<value>', '<NAME>');`).

The functions read the environment first and then Vault, and pick up a new Vault value within a minute — no redeploy.

| What | Value |
| --- | --- |
| App (live) | https://ajxtsl-cmyk.github.io/reels-coach/ |
| Supabase project | `antzy` · ref `witiqhvwneakocpvbqyo` · region ap-southeast-1 · Free plan |
| API base | `https://witiqhvwneakocpvbqyo.supabase.co/functions/v1/api` |
| OAuth redirect URI pattern | `https://witiqhvwneakocpvbqyo.supabase.co/functions/v1/api/connect/callback/<network>` |
| Already generated (in Vault) | `ANTZY_TOKEN_KEY` (encrypts saved logins), `ANTZY_CRON_SECRET` (scheduler → worker) |

---

## 0. Supabase Auth (needed before real users sign up)

Dashboard → Authentication:

1. **URL Configuration** → Site URL `https://ajxtsl-cmyk.github.io/reels-coach/`; add the same URL to **Redirect URLs**.
   (Until this is set, confirmation and reset links send people to `localhost`.)
2. **Emails / SMTP**: the built-in mailer only sends to members of the Supabase organisation and only a few per hour.
   For real sign-ups either add custom SMTP (e.g. Resend, Postmark, Amazon SES — a sending domain you own) **or**
   turn off "Confirm email" for a closed beta. Customise the confirm / reset templates with the Antzy name.
3. Optional: Attack Protection → leaked-password protection (Pro plan feature; the free plan shows a warning).

## 1. Instagram (Instagram API with Instagram Login)

1. https://developers.facebook.com/apps → Create app → use case **"Manage messaging & content on Instagram"** (Business type).
2. Instagram → **API setup with Instagram login** → Business login settings → OAuth redirect URI:
   `https://witiqhvwneakocpvbqyo.supabase.co/functions/v1/api/connect/callback/instagram`
3. Permissions used: `instagram_business_basic`, `instagram_business_content_publish`, `instagram_business_manage_insights` (comment counts come from insights; Antzy does not request `instagram_business_manage_comments`).
4. Secrets: `IG_APP_ID` (Instagram app ID), `IG_APP_SECRET` (Instagram app secret). Optional `IG_GRAPH_VERSION` (default `v23.0`).
5. **Review**: until App Review grants *Advanced Access* for those permissions, only Instagram accounts added as testers (App roles → Instagram testers) can connect.
   Needs Business Verification of the Meta business, a privacy policy URL, a data-deletion URL/instructions, and a screencast of: connect → upload → approve → post → insights.
6. Accounts must be **professional** (Business or Creator). Trial reels: Instagram decides eligibility; Antzy holds a trial reel with a message if the account is not eligible (`TRIAL_REEL_FALLBACK=hold|normal`, default hold).

## 2. Facebook Pages (reels)

1. Same Meta developer account, a **Business** app with **Facebook Login for Business** (can be the same app as Instagram or a second one).
2. Facebook Login for Business → Settings → Valid OAuth redirect URIs:
   `https://witiqhvwneakocpvbqyo.supabase.co/functions/v1/api/connect/callback/facebook`
   Optional: create a *Configuration* (Login for Business → Configurations) and set its ID as `META_LOGIN_CONFIG_ID`.
3. Permissions: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `read_insights`, `business_management`.
4. Secrets: `META_APP_ID`, `META_APP_SECRET` (optional `FB_GRAPH_VERSION`, `META_LOGIN_CONFIG_ID`).
5. **Review**: Advanced Access for those permissions via App Review + Business Verification. Before review only app admins/developers/testers can connect.
   Antzy posts to the first Page the user grants (multi-Page choice is a later version). Reels must be 3–90 s.

## 3. TikTok (Content Posting API — Direct Post)

1. https://developers.tiktok.com → Manage apps → Create app. Add products **Login Kit** and **Content Posting API** (enable *Direct Post*).
2. Login Kit → Redirect URI: `https://witiqhvwneakocpvbqyo.supabase.co/functions/v1/api/connect/callback/tiktok`
3. Scopes: `user.info.basic`, `video.publish`, `video.list`.
4. Secrets: `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`.
5. **Audit**: until TikTok audits the app, every post is forced to **Only me** (SELF_ONLY), the creator account must be private, and only a handful of users can post per day.
   After TikTok approves the audit, set `TIKTOK_AUDITED=true`. The app already follows TikTok's UX rules (user picks privacy with no default; comments/duet/stitch off unless the user turns them on; commercial-content disclosure; music confirmation text; creator info is checked before posting).
6. App review needs a demo video, privacy policy and terms URLs, and the domain verified for the app's website.

## 4. YouTube (Data API v3 + Analytics)

1. https://console.cloud.google.com → new project "Antzy" → enable **YouTube Data API v3** and **YouTube Analytics API**.
2. OAuth consent screen: External; app name Antzy, support email, privacy policy URL, authorised domain. Scopes:
   `youtube.upload`, `youtube.readonly`, `yt-analytics.readonly`.
3. Credentials → OAuth client ID (Web application) → Authorised redirect URI:
   `https://witiqhvwneakocpvbqyo.supabase.co/functions/v1/api/connect/callback/youtube`
4. Secrets: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
5. **Verification**: while the consent screen is in *Testing*, only listed test users (max 100) can connect and refresh tokens expire after 7 days. For public use submit **OAuth verification** (sensitive scopes; demo video required).
6. Quota: `videos.insert` has its own bucket of 100 uploads/day per project (Antzy stops at `YOUTUBE_APP_DAILY_UPLOADS`, default 90, and holds the rest with a message). More needs a YouTube API compliance audit / quota extension form.

## 5. Top 5 trending data

* **YouTube** (Shorts ≤ 3 min and longer Videos): an **API key** from the same Google project (Credentials → API key, restrict it to YouTube Data API v3). Secret `YOUTUBE_API_KEY`.
  Uses `search.list order=viewCount publishedAfter=<window>` for day/week/month plus `videos.list chart=mostPopular` for today; `search.list` has its own bucket of 100 calls/day — the 6-hourly refresh uses 24 a day, plus 24 per niche (so at most 3 niches on the default quota).
  Optional: `TRENDING_REGION` (default `MY`), `TRENDING_NICHES` (comma list, e.g. `home services,feng shui`), `SHORTS_MAX_SEC` (default 180).
* **Instagram reels / TikTok**: neither network offers an official "trending" API for third parties. Antzy has a pluggable provider: any HTTPS endpoint that returns
  `{"items":[{"title","channel","url","thumbnail_url","views","published_at","duration_sec"}]}` for `?network=instagram|tiktok&window=day|week|month&format=reels|shorts&region=MY&niche=`.
  Options: TikTok Research API (academic/commercial approval needed), TikTok Creative Center data via a licensed vendor, or a licensed social-data vendor (e.g. Data365, Apify actors run under your own account — check each vendor's terms). Secrets `TRENDING_PROVIDER_URL`, `TRENDING_PROVIDER_KEY` (both needed; sent as `Authorization: Bearer`).
  Until then the Top 5 screen shows clearly labelled **sample** rows that link to public search pages. Antzy only stores title, numbers, thumbnail URL and link — never the video.

## 6. Payments — Stripe in ringgit (test mode first)

1. Stripe Dashboard → **Test mode** → Developers → API keys → secret key `sk_test_…` → secret `STRIPE_SECRET_KEY`.
2. Developers → Webhooks → endpoint `https://witiqhvwneakocpvbqyo.supabase.co/functions/v1/api/stripe/webhook`, events:
   `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`.
   Signing secret `whsec_…` → secret `STRIPE_WEBHOOK_SECRET`.
3. Set prices (ringgit, in sen) — none are set yet, so checkout replies "price not set" and charges nothing:
   `update public.plans set price_myr_cents = 4900 where code = 'growth';` (example RM 49) — Coach likewise. Studio stays inactive (later version).
4. Settings → Payment methods: enable cards; **FPX** in Stripe supports one-off payments — check whether your account can use it for subscriptions; otherwise subscriptions are card-only and FPX can be offered for annual one-off payments later.
5. Customer portal (Settings → Billing → Customer portal) → enable cancel and update payment method.
6. **Going live is blocked in code**: a `sk_live_…` key is refused unless `ANTZY_BILLING_LIVE=true` is also set. Do that only after test checkouts pass.
   No Stripe products or prices are created — checkout uses inline ringgit prices.

## 7. AI caption drafts (optional)

Without a key, captions come from Antzy's BM / EN / 中文 templates (works now). For AI drafts set an OpenAI-compatible endpoint:
`ANTZY_LLM_API_KEY`, optional `ANTZY_LLM_BASE_URL` (default `https://api.openai.com/v1`), `ANTZY_LLM_MODEL` (default `gpt-4o-mini`). It costs money per call — set a usage cap with the provider.

## 8. Other settings (optional)

`ANTZY_APP_URL` (default the GitHub Pages URL; set when you move to a custom domain), `MIN_GAP_MINUTES` (30), `MAX_PUBLISH_ATTEMPTS` (3),
`DAILY_LIMIT_INSTAGRAM|FACEBOOK|TIKTOK|YOUTUBE` (per account per 24 h; defaults 100/30/15/100 — re-check each network's current limit).

## 9. Before public launch

* Legal pages (built from `scripts/build-legal.py`; edit the facts at the top and re-run):
  - Privacy Policy: https://ajxtsl-cmyk.github.io/reels-coach/privacy/
  - Terms of Service: https://ajxtsl-cmyk.github.io/reels-coach/terms/
  - Data deletion instructions: https://ajxtsl-cmyk.github.io/reels-coach/data-deletion/
  Still to fill in (shown highlighted on the pages): contact email, company registration number, registered address. Have a lawyer review before public launch.
  Use these URLs in Meta App Dashboard (Privacy Policy URL, Terms URL, User data deletion → Data deletion instructions URL), TikTok app settings, and the Google OAuth consent screen.
* A custom domain for the app (GitHub Pages custom domain or another host), then update Site URL, redirect URLs and `ANTZY_APP_URL`.
* Supabase Free plan: 50 MB per upload, 1 GB storage, projects pause after a week without activity. Upgrade to Pro (US$25/month) before real customers — that is a paid change, so it is not done.
