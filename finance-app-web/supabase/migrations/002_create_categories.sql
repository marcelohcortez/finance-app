-- Categories for expense/income tagging
create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  icon text,
  color text,
  type text not null check (type in ('expense', 'income')),
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

alter table categories enable row level security;

create policy "Categories are owner-scoped select" on categories
  for select using (auth.uid() = user_id);
create policy "Categories are owner-scoped insert" on categories
  for insert with check (auth.uid() = user_id);
create policy "Categories are owner-scoped update" on categories
  for update using (auth.uid() = user_id);
create policy "Categories are owner-scoped delete" on categories
  for delete using (auth.uid() = user_id);

create index if not exists categories_user_id_idx on categories (user_id);
