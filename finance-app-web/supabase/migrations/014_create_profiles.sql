-- Per-user app preferences: display name and preferred display currency. This is a display
-- preference only (no live exchange-rate feed exists yet) - it does not convert stored amounts.
create table if not exists profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  currency text not null default 'SEK' check (currency in ('SEK', 'BRL', 'EUR', 'USD')),
  created_at timestamptz not null default now()
);

alter table profiles enable row level security;

create policy "Profiles are owner-scoped select" on profiles
  for select using (auth.uid() = user_id);
create policy "Profiles are owner-scoped insert" on profiles
  for insert with check (auth.uid() = user_id);
create policy "Profiles are owner-scoped update" on profiles
  for update using (auth.uid() = user_id);

-- Backfill a profile for every user that already existed before this migration (the signup
-- trigger below only fires for users created from this point on).
insert into profiles (user_id)
select id from auth.users
on conflict (user_id) do nothing;

create or replace function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into profiles (user_id) values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created_seed_profile
  after insert on auth.users
  for each row execute function public.handle_new_user_profile();

revoke execute on function public.handle_new_user_profile() from public, anon, authenticated;
