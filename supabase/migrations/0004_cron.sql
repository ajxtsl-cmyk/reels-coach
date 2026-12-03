-- Remake list uniqueness, owner-scoped claim, and the scheduled jobs (pg_cron + pg_net → worker function).
create unique index if not exists remakes_post_unique on public.remakes(post_id) where post_id is not null;

drop function if exists public.srv_claim_due_posts(int);
create or replace function public.srv_claim_due_posts(p_limit int default 10, p_owner uuid default null)
returns setof public.posts language plpgsql security definer set search_path = '' as $$
begin
  return query
  update public.posts p set status = 'publishing', locked_at = now(), attempts = p.attempts + 1
  where p.id in (
    select id from public.posts
    where network_post_id is null and (p_owner is null or owner_id = p_owner) and (
          (status = 'approved' and approved_at is not null and (post_now or scheduled_at <= now()))
       or (status = 'publishing' and (publish_state->>'next_check_at') is not null and (publish_state->>'next_check_at')::timestamptz <= now() and (locked_at is null or locked_at < now() - interval '2 minutes'))
       or (status = 'publishing' and locked_at < now() - interval '15 minutes'))
    order by coalesce(scheduled_at, created_at)
    limit p_limit
    for update skip locked)
  returning p.*;
end $$;
revoke execute on function public.srv_claim_due_posts(int, uuid) from public, anon, authenticated;
grant execute on function public.srv_claim_due_posts(int, uuid) to service_role;

create extension if not exists pg_cron;
create extension if not exists pg_net;

create or replace function private.call_worker(job text) returns bigint language sql security definer set search_path = '' as $$
  select net.http_post(
    url := 'https://witiqhvwneakocpvbqyo.supabase.co/functions/v1/worker/' || job,
    headers := jsonb_build_object('Content-Type','application/json','x-antzy-cron',(select decrypted_secret from vault.decrypted_secrets where name = 'ANTZY_CRON_SECRET' limit 1)),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000)
$$;
revoke execute on function private.call_worker(text) from public, anon, authenticated;

select cron.schedule('antzy-publish', '* * * * *', $$select private.call_worker('publish')$$);
select cron.schedule('antzy-insights', '0 19 * * *', $$select private.call_worker('insights')$$);   -- 03:00 Malaysia time
select cron.schedule('antzy-trending', '15 */6 * * *', $$select private.call_worker('trending')$$);
select cron.schedule('antzy-cleanup', '30 19 * * *', $$select private.call_worker('cleanup')$$);
