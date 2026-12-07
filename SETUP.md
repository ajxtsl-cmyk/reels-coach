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

## 1. Instagram (Instagram API with **Unified Login** — Facebook Login for Business)

Meta app **Antzy** · App ID `1934246954407699` · business portfolio *Antzy* (`2049738442369692`).
Use case **"Manage messaging & content on Instagram" → API setup with Unified login**. There is no separate Instagram app ID/secret in this setup;
the login is Facebook Login for Business with a *configuration*, and it returns a **Business Integration System User (BISU) token** for the
business that connects (not a user token). That token does not expire, needs no Facebook Page, and all calls go to `graph.facebook.com`.
Docs: [Unified Login get started](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started) ·
[permissions](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/permissions) ·
[Facebook Login for Business](https://developers.facebook.com/docs/facebook-login/facebook-login-for-business).

1. **Facebook Login for Business → Configurations → Create configuration** (see the exact spec below) and copy its **Configuration ID**.
2. **Facebook Login for Business → Settings → Valid OAuth Redirect URIs** — add both:
   `https://witiqhvwneakocpvbqyo.supabase.co/functions/v1/api/connect/callback/instagram`
   `https://witiqhvwneakocpvbqyo.supabase.co/functions/v1/api/connect/callback/facebook`
   Keep *Client OAuth login*, *Web OAuth login*, *Enforce HTTPS* and *Use Strict Mode for redirect URIs* on. *Require app secret* may be on: Antzy sends `appsecret_proof` on every call.
3. Permissions used (Unified Login names): `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights` (comment counts come from insights; no comment or message management).
   The `instagram_business_*` permissions shown under "API setup with Instagram login" belong to the other setup and are not used by this flow.
4. Secrets: `META_APP_ID`, `META_APP_SECRET` (App settings → Basic), `META_IG_LOGIN_CONFIG_ID`. Optional `IG_GRAPH_VERSION` (default `v27.0`).
   Instagram stays dry-run until all three are set.
5. **Testing before review**: the person connecting must have a role on the app (admin/developer/tester), and their Instagram professional account must be in a business portfolio they can share.
6. **Review**: Advanced Access for `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights` **and `public_profile`** (required for Facebook Login for Business apps), Business Verification, app in **Live** mode,
   privacy policy / terms / data-deletion URLs (section 9) and a screencast: connect → upload → approve → post → insights.
7. Accounts must be **professional** (Business or Creator). Trial reels: Instagram decides eligibility; Antzy holds a trial reel with a message if the account is not eligible (`TRIAL_REEL_FALLBACK=hold|normal`, default hold).
8. Older setup still supported: an app on *API setup with Instagram login* can instead set `IG_APP_ID` + `IG_APP_SECRET` (scopes `instagram_business_basic,…content_publish,…manage_insights`, host `graph.instagram.com`).
   If both sets exist, Unified Login wins for new connections; existing connections keep working on the setup they were made with.

**Configuration spec — "Antzy – Instagram"**

| Field | Value |
| --- | --- |
| Name | `Antzy – Instagram` |
| Login variation | General (not WhatsApp Embedded Signup) |
| Access token type | **System-user access token** (Business Integration System User) |
| Token expiration | **Never** |
| Assets | **Instagram accounts** only (no Pages, ad accounts, pixels, catalogs) |
| Permissions | `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights` (only) |

After saving, the configuration should show **"Instagram Login Compatible"** and be selectable under *API setup with Unified login*.
If the portal insists on `instagram_manage_messages`, leave Antzy's code as is (it never calls messaging) but note in App Review that it is not used, or remove it if allowed.

## 2. Facebook Pages (reels) — same Meta app

1. Same app (**Antzy**, `1934246954407699`): Add use case **"Manage everything on your Page"** (Pages API), then add the permissions below.
2. Create a second Facebook Login for Business configuration (spec below) and copy its ID. Redirect URI (already added in 1.2):
   `https://witiqhvwneakocpvbqyo.supabase.co/functions/v1/api/connect/callback/facebook`
3. Permissions: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `read_insights`, `business_management` (Meta requires it when a system-user token manages a Page).
4. Secrets: `META_APP_ID`, `META_APP_SECRET` (shared with Instagram), `META_FB_LOGIN_CONFIG_ID` (older name `META_LOGIN_CONFIG_ID` also works). Optional `FB_GRAPH_VERSION` (default `v27.0`).
   Facebook stays dry-run until a configuration ID is set. With a system-user token Antzy skips the long-lived exchange and gets the Page token from `/me/accounts`.
5. **Review**: Advanced Access for those permissions via App Review + Business Verification. Before review only people with a role on the app can connect.
   Antzy posts to the first Page the business shares (multi-Page choice is a later version). Reels must be 3–90 s.

**Configuration spec — "Antzy – Facebook Page"**

| Field | Value |
| --- | --- |
| Name | `Antzy – Facebook Page` |
| Login variation | General |
| Access token type | **System-user access token** |
| Token expiration | **Never** |
| Assets | **Pages** only |
| Permissions | `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `read_insights`, `business_management` |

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

## 8b. Hosting on Cloudflare Pages (Direct Upload)

1. Build the zip: `scripts/build-cloudflare.sh` → `/workspace/antzy-notes/antzy-cloudflare.zip` (index.html at the zip root; allowlisted files only; fails on secret-looking values).
2. Cloudflare → Workers & Pages → Create → Pages → **Upload assets** → project name **`antzy`** → drop the zip. Later uploads: the project → *Create deployment*.
3. The app uses relative paths and #hash routing, so the same files work at `https://antzy.pages.dev/`, a custom domain and GitHub Pages `/reels-coach/`.
   `_headers` adds security headers; `_redirects` sends old `/reels-coach/...` links to the root; `404.html` handles unknown paths.
4. Return links after a network login, Stripe checkout or the billing portal go back to the site the user started from when it is
   GitHub Pages `/reels-coach/`, `https://antzy.pages.dev`, `https://<preview>.antzy.pages.dev`, or an origin in **`ANTZY_APP_ORIGINS`**
   (comma-separated, e.g. `https://app.antzy.my,https://*.other-name.pages.dev`). Anything else falls back to `ANTZY_APP_URL` (default GitHub Pages).
   If the project gets a different name or a custom domain, add it to `ANTZY_APP_ORIGINS` (Vault or Edge Function secrets), and set `ANTZY_APP_URL` to the main address once it moves.
5. Supabase → Authentication → URL Configuration → **Redirect URLs**: add `https://antzy.pages.dev/**` and `https://*.antzy.pages.dev/**` (and the custom domain).
   Set **Site URL** to the address you want sign-up / reset emails to fall back to.
6. Meta, TikTok and Google OAuth redirect URIs do **not** change (they point at the Supabase function). The TikTok URL-prefix verification file is for github.io only;
   if TikTok needs the new domain, verify it separately. Update the privacy / terms / data-deletion URLs in each developer portal only if you switch them to the new domain.

## 9. Before public launch

* Legal pages (built from `scripts/build-legal.py`; edit the facts at the top and re-run):
  - Privacy Policy: https://ajxtsl-cmyk.github.io/reels-coach/privacy/
  - Terms of Service: https://ajxtsl-cmyk.github.io/reels-coach/terms/
  - Data deletion instructions: https://ajxtsl-cmyk.github.io/reels-coach/data-deletion/
  Still to fill in (shown highlighted on the pages): contact email, company registration number, registered address. Have a lawyer review before public launch.
  Use these URLs in Meta App Dashboard (Privacy Policy URL, Terms URL, User data deletion → Data deletion instructions URL), TikTok app settings, and the Google OAuth consent screen.
* A custom domain for the app (GitHub Pages custom domain or another host), then update Site URL, redirect URLs and `ANTZY_APP_URL`.
* Supabase Free plan: 50 MB per upload, 1 GB storage, projects pause after a week without activity. Upgrade to Pro (US$25/month) before real customers — that is a paid change, so it is not done.
