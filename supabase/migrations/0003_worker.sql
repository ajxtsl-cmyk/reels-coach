-- Worker support: resumable publish state, Vault-backed config, token key, cron.
alter table public.posts add column if not exists publish_state jsonb not null default '{}'::jsonb;

-- server config: env vars win (in the function); then Vault secret; then private.config
create or replace function public.srv_config(k text) returns text language plpgsql security definer set search_path = '' stable as $$
declare v text;
begin
  begin
    select decrypted_secret into v from vault.decrypted_secrets where name = k limit 1;
  exception when others then v := null; end;
  if v is null then select value into v from private.config where key = k; end if;
  return v;
end $$;
revoke execute on function public.srv_config(text) from public, anon, authenticated;
grant execute on function public.srv_config(text) to service_role;

-- claim due posts, including ones waiting on a network to finish processing
create or replace function public.srv_claim_due_posts(p_limit int default 10)
returns setof public.posts language plpgsql security definer set search_path = '' as $$
begin
  return query
  update public.posts p set status = 'publishing', locked_at = now(), attempts = p.attempts + 1
  where p.id in (
    select id from public.posts
    where network_post_id is null and (
          (status = 'approved' and approved_at is not null and (post_now or scheduled_at <= now()))
       or (status = 'publishing' and (publish_state->>'next_check_at') is not null and (publish_state->>'next_check_at')::timestamptz <= now() and (locked_at is null or locked_at < now() - interval '2 minutes'))
       or (status = 'publishing' and locked_at < now() - interval '15 minutes'))
    order by coalesce(scheduled_at, created_at)
    limit p_limit
    for update skip locked)
  returning p.*;
end $$;
revoke execute on function public.srv_claim_due_posts(int) from public, anon, authenticated;
grant execute on function public.srv_claim_due_posts(int) to service_role;

-- the guard must also protect publish_state from clients
create or replace function public.posts_guard() returns trigger language plpgsql as $$
declare
  is_client boolean := current_user in ('authenticated','anon');
  content_changed boolean;
begin
  if not is_client then return new; end if;
  if tg_op = 'INSERT' then
    if new.status not in ('draft','needs_approval','approved') then
      raise exception 'A new post can only be a draft, waiting for approval, or approved';
    end if;
    new.network_post_id := null; new.network_url := null; new.posted_at := null; new.dry_run := false;
    new.attempts := 0; new.locked_at := null; new.last_error := null; new.publish_state := '{}'::jsonb;
    new.approved_at := case when new.status = 'approved' then now() else null end;
    return new;
  end if;
  if old.status in ('publishing','posted') then
    raise exception 'This post is % and can no longer be changed', old.status;
  end if;
  new.network_post_id := old.network_post_id; new.network_url := old.network_url; new.posted_at := old.posted_at;
  new.dry_run := old.dry_run; new.attempts := old.attempts; new.locked_at := old.locked_at;
  new.idempotency_key := old.idempotency_key; new.owner_id := old.owner_id; new.publish_state := old.publish_state;
  if new.status not in ('draft','needs_approval','approved','skipped') then
    raise exception 'Status % is set by Antzy, not by the app', new.status;
  end if;
  content_changed := (new.caption, new.title, new.hashtags, new.options, new.scheduled_at, new.post_now, new.video_id, new.network)
                     is distinct from (old.caption, old.title, old.hashtags, old.options, old.scheduled_at, old.post_now, old.video_id, old.network);
  if new.status = 'approved' and old.status = 'approved' and content_changed then
    new.status := 'needs_approval';
  end if;
  if new.status = 'approved' and (old.status <> 'approved' or old.approved_at is null) then
    new.approved_at := now(); new.last_error := null;
  elsif new.status <> 'approved' then
    new.approved_at := null;
  else
    new.approved_at := old.approved_at;
  end if;
  return new;
end $$;

-- generated secrets live in Vault (never in the repo)
do $$ begin
  if not exists (select 1 from vault.secrets where name = 'ANTZY_TOKEN_KEY') then
    perform vault.create_secret(encode(gen_random_bytes(32),'base64'), 'ANTZY_TOKEN_KEY', 'AES-256-GCM key for network tokens');
  end if;
  if not exists (select 1 from vault.secrets where name = 'ANTZY_CRON_SECRET') then
    perform vault.create_secret(encode(gen_random_bytes(24),'hex'), 'ANTZY_CRON_SECRET', 'Shared secret between pg_cron and the worker function');
  end if;
end $$;
