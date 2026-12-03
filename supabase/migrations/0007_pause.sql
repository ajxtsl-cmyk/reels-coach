-- Auto-post paused: approved posts wait (posts already uploading still finish).
create or replace function public.srv_claim_due_posts(p_limit int default 10, p_owner uuid default null)
returns setof public.posts language plpgsql security definer set search_path = '' as $$
begin
  return query
  update public.posts p set status = 'publishing', locked_at = now(), attempts = p.attempts + 1
  where p.id in (
    select id from public.posts
    where network_post_id is null and (p_owner is null or owner_id = p_owner)
      and not exists (select 1 from public.settings st where st.owner_id = posts.owner_id and st.auto_post = false and posts.status = 'approved')
      and (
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
