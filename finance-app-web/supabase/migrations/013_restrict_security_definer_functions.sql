-- These SECURITY DEFINER functions are only ever meant to run as a trigger (handle_new_user_categories)
-- or be called by the server's service-role client (take_rate_limit_attempt). Postgres grants EXECUTE
-- on new functions to PUBLIC by default, which exposes them to anon/authenticated callers via
-- PostgREST's /rpc/ endpoint. Lock that down; service_role is unaffected by these revokes.
revoke execute on function public.handle_new_user_categories() from public, anon, authenticated;
revoke execute on function public.take_rate_limit_attempt(text, int, int) from public, anon, authenticated;
