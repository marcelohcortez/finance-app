-- Investments: crypto and stock positions
create table if not exists investments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  account_id uuid references accounts (id) on delete set null,
  asset_type text not null check (asset_type in ('crypto', 'stock')),
  asset_symbol text not null,
  quantity numeric(20, 8) not null check (quantity >= 0),
  purchase_price numeric(14, 4) not null,
  purchase_date timestamptz not null,
  current_price numeric(14, 4) not null default 0,
  last_price_update timestamptz,
  created_at timestamptz not null default now()
);

alter table investments enable row level security;

create policy "Investments are owner-scoped select" on investments
  for select using (auth.uid() = user_id);
create policy "Investments are owner-scoped insert" on investments
  for insert with check (auth.uid() = user_id);
create policy "Investments are owner-scoped update" on investments
  for update using (auth.uid() = user_id);
create policy "Investments are owner-scoped delete" on investments
  for delete using (auth.uid() = user_id);

create index if not exists investments_user_id_idx on investments (user_id);
create index if not exists investments_asset_symbol_idx on investments (asset_symbol);
