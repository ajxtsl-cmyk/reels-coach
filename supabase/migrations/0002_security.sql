-- RLS, approval gate, sign-up bootstrap, storage, server-only RPCs.

-- owner_id defaults to the caller
alter table public.connections alter column owner_id set default auth.uid();
alter table public.videos alter column owner_id set default auth.uid();
alter table public.posts alter column owner_id set default auth.uid();
alter table public.remakes alter column owner_id set default auth.uid();
alter table public.kits alter column owner_id set default auth.uid();
alter table public.notifications alter column owner_id set default auth.uid();

-- ---------- enable RLS everywhere ----------
alter table public.profiles enable row level security;
alter table public.brands enable row level security;
alter table public.settings enable row level security;
alter table public.connections enable row level security;
alter table public.videos enable row level security;
alter table public.posts enable row level security;
alter table public.post_stats enable row level security;
alter table public.remakes enable row level security;
alter table public.kits enable row level security;
alter table public.notifications enable row level security;
alter table public.publish_log enable row level security;
alter table public.plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.invoices enable row level security;
alter table public.trending_items enable row level security;
alter table private.connection_tokens enable row level security;
alter table private.oauth_states enable row level security;
alter table private.config enable row level security;

-- profiles
create policy profiles_sel on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_upd on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
-- brands (one per account, created at sign-up)
create policy brands_sel on public.brands for select to authenticated using (owner_id = (select auth.uid()));
create policy brands_upd on public.brands for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
-- settings
create policy settings_sel on public.settings for select to authenticated using (owner_id = (select auth.uid()));
create policy settings_upd on public.settings for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
-- connections: read + remove own; created by the server only
create policy conn_sel on public.connections for select to authenticated using (owner_id = (select auth.uid()));
create policy conn_del on public.connections for delete to authenticated using (owner_id = (select auth.uid()));
-- full CRUD on own rows
do $$ declare t text; begin
  foreach t in array array['videos','posts','remakes','kits'] loop
    execute format('create policy %1$s_sel on public.%1$s for select to authenticated using (owner_id = (select auth.uid()))', t);
    execute format('create policy %1$s_ins on public.%1$s for insert to authenticated with check (owner_id = (select auth.uid()))', t);
    execute format('create policy %1$s_upd on public.%1$s for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t);
    execute format('create policy %1$s_del on public.%1$s for delete to authenticated using (owner_id = (select auth.uid()))', t);
  end loop;
end $$;
-- read-only for the user
create policy stats_sel on public.post_stats for select to authenticated using (owner_id = (select auth.uid()));
create policy log_sel on public.publish_log for select to authenticated using (owner_id = (select auth.uid()));
create policy subs_sel on public.subscriptions for select to authenticated using (owner_id = (select auth.uid()));
create policy inv_sel on public.invoices for select to authenticated using (owner_id = (select auth.uid()));
create policy notif_sel on public.notifications for select to authenticated using (owner_id = (select auth.uid()));
create policy notif_upd on public.notifications for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy notif_del on public.notifications for delete to authenticated using (owner_id = (select auth.uid()));
-- shared public data
create policy plans_sel on public.plans for select to anon, authenticated using (true);
create policy trending_sel on public.trending_items for select to anon, authenticated using (true);
-- private.* has RLS on and no policies: only service_role / postgres can touch it.

-- ---------- approval gate on posts ----------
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
    new.attempts := 0; new.locked_at := null; new.last_error := null;
    new.approved_at := case when new.status = 'approved' then now() else null end;
    return new;
  end if;

  -- UPDATE
  if old.status in ('publishing','posted') then
    raise exception 'This post is % and can no longer be changed', old.status;
  end if;
  -- server-owned fields keep their values
  new.network_post_id := old.network_post_id; new.network_url := old.network_url; new.posted_at := old.posted_at;
  new.dry_run := old.dry_run; new.attempts := old.attempts; new.locked_at := old.locked_at;
  new.idempotency_key := old.idempotency_key; new.owner_id := old.owner_id;
  if new.status not in ('draft','needs_approval','approved','skipped') then
    raise exception 'Status % is set by Antzy, not by the app', new.status;
  end if;
  content_changed := (new.caption, new.title, new.hashtags, new.options, new.scheduled_at, new.post_now, new.video_id, new.network)
                     is distinct from (old.caption, old.title, old.hashtags, old.options, old.scheduled_at, old.post_now, old.video_id, old.network);
  if new.status = 'approved' and old.status = 'approved' and content_changed then
    -- edited after approval: needs a fresh approval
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
create trigger posts_guard before insert or update on public.posts for each row execute function public.posts_guard();

create or replace function public.posts_delete_guard() returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated','anon') and old.status = 'publishing' then
    raise exception 'This post is being published right now';
  end if;
  return old;
end $$;
create trigger posts_delete_guard before delete on public.posts for each row execute function public.posts_delete_guard();

-- ---------- sign-up bootstrap ----------
insert into public.plans(code,name,price_myr_cents,interval,trial_days,features,active,sort) values
 ('coach','Coach',null,'month',14,'["Hook coach, caption builder, video kit builder","Top 5 trending and Remix Lab","No network connection needed"]',true,1),
 ('growth','Growth',null,'month',14,'["Everything in Coach","Connect Instagram, Facebook, TikTok, YouTube","Publish and schedule with approval","Insights and remake list"]',true,2),
 ('studio','Studio',null,'month',14,'["Several brands and team roles (later version)"]',false,3)
on conflict (code) do nothing;

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare lang public.app_lang := 'en';
begin
  begin lang := coalesce(nullif(new.raw_user_meta_data->>'language',''),'en')::public.app_lang; exception when others then lang := 'en'; end;
  insert into public.profiles(id,email,display_name,language) values (new.id, new.email, coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1)), lang);
  insert into public.brands(owner_id,name,languages) values (new.id, coalesce(nullif(new.raw_user_meta_data->>'brand',''),'My brand'), array[lang]::public.app_lang[]);
  insert into public.settings(owner_id) values (new.id);
  insert into public.subscriptions(owner_id,plan_code,status,trial_ends_at) values (new.id,'growth','trialing', now() + interval '14 days');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- storage: private bucket, one folder per user ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos','videos',false, 52428800, array['video/mp4','video/quicktime','video/webm','video/x-m4v'])
on conflict (id) do nothing;
create policy videos_obj_sel on storage.objects for select to authenticated using (bucket_id = 'videos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy videos_obj_ins on storage.objects for insert to authenticated with check (bucket_id = 'videos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy videos_obj_upd on storage.objects for update to authenticated using (bucket_id = 'videos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy videos_obj_del on storage.objects for delete to authenticated using (bucket_id = 'videos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------- server-only RPCs (service_role) ----------
create or replace function public.srv_config(k text) returns text language sql security definer set search_path = '' stable as $$
  select value from private.config where key = k
$$;

create or replace function public.srv_save_token(p_connection uuid, p_owner uuid, p_access text, p_refresh text, p_expires timestamptz, p_meta jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into private.connection_tokens(connection_id, owner_id, access_token_enc, refresh_token_enc, token_expires_at, meta, updated_at)
  values (p_connection, p_owner, p_access, p_refresh, p_expires, coalesce(p_meta,'{}'::jsonb), now())
  on conflict (connection_id) do update set access_token_enc = excluded.access_token_enc,
    refresh_token_enc = coalesce(excluded.refresh_token_enc, private.connection_tokens.refresh_token_enc),
    token_expires_at = excluded.token_expires_at, meta = private.connection_tokens.meta || excluded.meta, updated_at = now()
$$;

create or replace function public.srv_get_token(p_connection uuid)
returns table(access_token_enc text, refresh_token_enc text, token_expires_at timestamptz, meta jsonb)
language sql security definer set search_path = '' stable as $$
  select access_token_enc, refresh_token_enc, token_expires_at, meta from private.connection_tokens where connection_id = p_connection
$$;

create or replace function public.srv_put_oauth_state(p_state text, p_owner uuid, p_network public.network, p_verifier text, p_redirect text)
returns void language sql security definer set search_path = '' as $$
  delete from private.oauth_states where created_at < now() - interval '1 hour';
  insert into private.oauth_states(state, owner_id, network, code_verifier, redirect_to) values (p_state, p_owner, p_network, p_verifier, p_redirect)
$$;

create or replace function public.srv_take_oauth_state(p_state text)
returns table(owner_id uuid, network public.network, code_verifier text, redirect_to text)
language sql security definer set search_path = '' as $$
  delete from private.oauth_states where state = p_state and created_at > now() - interval '1 hour'
  returning owner_id, network, code_verifier, redirect_to
$$;

-- claim due, approved posts (skip locked so two workers never take the same row)
create or replace function public.srv_claim_due_posts(p_limit int default 10)
returns setof public.posts language plpgsql security definer set search_path = '' as $$
begin
  return query
  update public.posts p set status = 'publishing', locked_at = now(), attempts = p.attempts + 1
  where p.id in (
    select id from public.posts
    where ((status = 'approved' and approved_at is not null and (post_now or scheduled_at <= now()))
       or (status = 'publishing' and locked_at < now() - interval '15 minutes'))
      and network_post_id is null
    order by coalesce(scheduled_at, created_at)
    limit p_limit
    for update skip locked)
  returning p.*;
end $$;

revoke execute on function public.srv_config(text), public.srv_save_token(uuid,uuid,text,text,timestamptz,jsonb), public.srv_get_token(uuid),
  public.srv_put_oauth_state(text,uuid,public.network,text,text), public.srv_take_oauth_state(text), public.srv_claim_due_posts(int)
  from public, anon, authenticated;
grant execute on function public.srv_config(text), public.srv_save_token(uuid,uuid,text,text,timestamptz,jsonb), public.srv_get_token(uuid),
  public.srv_put_oauth_state(text,uuid,public.network,text,text), public.srv_take_oauth_state(text), public.srv_claim_due_posts(int)
  to service_role;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
