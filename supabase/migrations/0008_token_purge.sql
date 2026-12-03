-- Delete saved network logins that stopped working (revoked or expired) within 7 days,
-- as promised in the Privacy Policy and required by the Google API / YouTube API Services policies.
create or replace function public.srv_purge_dead_tokens() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from private.connection_tokens t
   using public.connections c
   where c.id = t.connection_id
     and c.status in ('needs_reconnect', 'disconnected')
     and t.updated_at < now() - interval '7 days';
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.srv_purge_dead_tokens() from public, anon, authenticated;
grant execute on function public.srv_purge_dead_tokens() to service_role;
