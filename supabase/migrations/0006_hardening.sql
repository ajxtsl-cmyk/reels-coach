-- Advisor fixes: fixed search_path on trigger functions; pg_net out of the public schema.
alter function public.touch_updated_at() set search_path = '';
alter function public.posts_guard() set search_path = '';
alter function public.posts_delete_guard() set search_path = '';
alter function public.posts_retry_reset() set search_path = '';
drop extension if exists pg_net;
create extension if not exists pg_net with schema extensions;
