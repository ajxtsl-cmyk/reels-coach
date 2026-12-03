-- Re-approving a failed / held / needs-reconnect post is a fresh try: reset the attempt counter.
create or replace function public.posts_retry_reset() returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated','anon') and tg_op = 'UPDATE'
     and new.status = 'approved' and old.status in ('failed','held','needs_reconnect') then
    new.attempts := 0; new.last_error := null;
  end if;
  return new;
end $$;
drop trigger if exists posts_retry_reset on public.posts;
-- runs after posts_guard (trigger names fire alphabetically)
create trigger posts_retry_reset before update on public.posts for each row execute function public.posts_retry_reset();
