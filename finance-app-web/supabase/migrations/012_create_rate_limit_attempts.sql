-- Backs rate limiting for the OAuth endpoints. A Vercel serverless function has no shared memory
-- between invocations, so counters live here instead of in-process.
create table if not exists rate_limit_attempts (
  key text primary key,
  count integer not null default 1,
  window_start timestamptz not null default now()
);

alter table rate_limit_attempts enable row level security;

-- Atomically increments the counter for `p_key`, resetting it if the window has elapsed, and
-- returns whether this attempt is still within `p_limit`. Atomic so concurrent requests from the
-- same key can't both read a stale count and both be let through.
create or replace function public.take_rate_limit_attempt(p_key text, p_limit int, p_window_seconds int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  insert into rate_limit_attempts (key, count, window_start)
  values (p_key, 1, now())
  on conflict (key) do update set
    count = case
      when rate_limit_attempts.window_start < now() - make_interval(secs => p_window_seconds)
        then 1
      else rate_limit_attempts.count + 1
    end,
    window_start = case
      when rate_limit_attempts.window_start < now() - make_interval(secs => p_window_seconds)
        then now()
      else rate_limit_attempts.window_start
    end
  returning count into v_count;
  return v_count <= p_limit;
end;
$$;
