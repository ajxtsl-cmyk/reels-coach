-- Antzy v1 core schema. Every user table is owner-scoped with RLS.
create extension if not exists pgcrypto;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------- enums ----------
create type public.network as enum ('instagram','facebook','tiktok','youtube');
create type public.conn_status as enum ('connected','needs_reconnect','disconnected','error');
create type public.conn_mode as enum ('live','sandbox');
create type public.post_status as enum ('draft','needs_approval','approved','publishing','posted','failed','needs_reconnect','held','skipped');
create type public.app_lang as enum ('en','ms','zh');

-- ---------- helpers ----------
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ---------- profiles (one per auth user) ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  language public.app_lang not null default 'en',
  onboarded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- brands (exactly one per account in v1) ----------
create table public.brands (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null default 'My brand',
  handle text,
  sells text,
  audience text,
  contact text,
  website text,
  languages public.app_lang[] not null default '{en}',
  niche text,
  slots jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.brands(owner_id);

-- ---------- settings: remake thresholds + defaults (held as data, not code) ----------
create table public.settings (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  thresholds jsonb not null default '{"followUpTimes":3,"followUpSkipMax":35,"followUpSharesPer100":8,"remakeTimes":3,"remakeSkipBelow":35,"recutSharesPer100":8,"recutSkipMin":40,"breakoutTimes":5,"usualMinPosts":10,"usualWindowDays":90}'::jsonb,
  defaults jsonb not null default '{}'::jsonb,
  auto_post boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ---------- connections (no tokens here; tokens live in private.connection_tokens) ----------
create table public.connections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  network public.network not null,
  mode public.conn_mode not null default 'sandbox',
  status public.conn_status not null default 'connected',
  account_name text,
  account_id text,
  account_kind text,
  scopes text[],
  expires_at timestamptz,
  last_checked_at timestamptz,
  last_error text,
  trial_reels_eligible boolean,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, network)
);
create index on public.connections(owner_id);

create table private.connection_tokens (
  connection_id uuid primary key references public.connections(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  access_token_enc text,
  refresh_token_enc text,
  token_expires_at timestamptz,
  meta jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table private.oauth_states (
  state text primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  network public.network not null,
  code_verifier text,
  redirect_to text,
  created_at timestamptz not null default now()
);

-- ---------- videos ----------
create table public.videos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null,
  file_name text,
  mime text,
  size_bytes bigint,
  duration_sec numeric,
  width int,
  height int,
  created_at timestamptz not null default now(),
  delete_after timestamptz
);
create index on public.videos(owner_id);

-- ---------- posts: one row per network ----------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  group_id uuid not null default gen_random_uuid(),
  video_id uuid references public.videos(id) on delete set null,
  network public.network not null,
  title text,
  caption text not null default '',
  hashtags text[] not null default '{}',
  languages public.app_lang[] not null default '{en}',
  options jsonb not null default '{}'::jsonb,
  scheduled_at timestamptz,
  post_now boolean not null default false,
  status public.post_status not null default 'needs_approval',
  approved_at timestamptz,
  idempotency_key text not null unique default encode(gen_random_bytes(16),'hex'),
  network_post_id text,
  network_url text,
  dry_run boolean not null default false,
  last_error text,
  attempts int not null default 0,
  locked_at timestamptz,
  posted_at timestamptz,
  kit_row jsonb,
  remake_of uuid references public.posts(id) on delete set null,
  source text not null default 'antzy',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.posts(owner_id);
create index on public.posts(status, scheduled_at);
create index on public.posts(group_id);
-- never the same video twice to one network
create unique index posts_one_video_per_network on public.posts(video_id, network) where video_id is not null and status not in ('skipped','failed');

-- ---------- statistics ----------
create table public.post_stats (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  fetched_at timestamptz not null default now(),
  views bigint, reach bigint, likes bigint, comments bigint, shares bigint, saves bigint,
  skip_rate numeric, avg_watch_sec numeric, length_sec numeric,
  simulated boolean not null default false
);
create index on public.post_stats(owner_id);
create index on public.post_stats(post_id, fetched_at desc);

-- ---------- remake list ----------
create table public.remakes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  title text,
  times_usual numeric,
  instruction text,
  suggested_hook text,
  suggested_caption text,
  status text not null default 'listed' check (status in ('listed','planned','done','dismissed')),
  created_at timestamptz not null default now()
);
create index on public.remakes(owner_id);

-- ---------- video kits ----------
create table public.kits (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.kits(owner_id);

-- ---------- notifications ("nothing fails silently") ----------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  message text not null,
  action text,
  ref uuid,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications(owner_id, created_at desc);

-- ---------- publish log ----------
create table public.publish_log (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  network public.network,
  event text not null,
  detail jsonb,
  at timestamptz not null default now()
);
create index on public.publish_log(owner_id, at desc);

-- ---------- billing (written only by the server) ----------
create table public.plans (
  code text primary key,
  name text not null,
  price_myr_cents int,            -- null = price not set yet
  interval text not null default 'month',
  trial_days int not null default 14,
  features jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  sort int not null default 0
);
create table public.subscriptions (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  plan_code text references public.plans(code),
  status text not null default 'trialing',
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  stripe_customer_id text,
  stripe_subscription_id text,
  test_mode boolean not null default true,
  updated_at timestamptz not null default now()
);
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  number text,
  amount_myr_cents int,
  status text,
  hosted_url text,
  stripe_invoice_id text unique,
  test_mode boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.invoices(owner_id);

-- ---------- Top 5 trending (shared, read-only for users) ----------
create table public.trending_items (
  id bigint generated always as identity primary key,
  run_id uuid not null,
  window_key text not null check (window_key in ('day','week','month')),
  format text not null check (format in ('reels','shorts','videos')),
  network text not null,
  rank int not null,
  title text,
  channel text,
  url text not null,
  thumbnail_url text,
  views bigint,
  published_at timestamptz,
  duration_sec int,
  niche text,
  region text,
  source text not null,
  sample boolean not null default false,
  fetched_at timestamptz not null default now()
);
create index on public.trending_items(window_key, format, fetched_at desc);

-- ---------- private config (cron secret, token key, provider keys) ----------
create table private.config (key text primary key, value text not null, updated_at timestamptz not null default now());

-- ---------- updated_at triggers ----------
create trigger t_profiles before update on public.profiles for each row execute function public.touch_updated_at();
create trigger t_brands before update on public.brands for each row execute function public.touch_updated_at();
create trigger t_connections before update on public.connections for each row execute function public.touch_updated_at();
create trigger t_posts before update on public.posts for each row execute function public.touch_updated_at();
create trigger t_kits before update on public.kits for each row execute function public.touch_updated_at();
