-- Financial strategy profiles (rule sets like "Bitcoin: Buy & HODL")
create table if not exists strategy_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  rules jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table strategy_profiles enable row level security;

create policy "Strategy profiles are owner-scoped select" on strategy_profiles
  for select using (auth.uid() = user_id);
create policy "Strategy profiles are owner-scoped insert" on strategy_profiles
  for insert with check (auth.uid() = user_id);
create policy "Strategy profiles are owner-scoped update" on strategy_profiles
  for update using (auth.uid() = user_id);
create policy "Strategy profiles are owner-scoped delete" on strategy_profiles
  for delete using (auth.uid() = user_id);

create index if not exists strategy_profiles_user_id_idx on strategy_profiles (user_id);
