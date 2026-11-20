-- Accounts: where money lives (bank, wallet, cash, crypto custody, etc.)
create table if not exists accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  type text not null check (type in ('bank', 'wallet', 'cash', 'crypto', 'credit_card', 'loan')),
  currency text not null default 'EUR',
  current_balance numeric(14, 2) not null default 0,
  institution text,
  created_at timestamptz not null default now()
);

alter table accounts enable row level security;

create policy "Accounts are owner-scoped select" on accounts
  for select using (auth.uid() = user_id);
create policy "Accounts are owner-scoped insert" on accounts
  for insert with check (auth.uid() = user_id);
create policy "Accounts are owner-scoped update" on accounts
  for update using (auth.uid() = user_id);
create policy "Accounts are owner-scoped delete" on accounts
  for delete using (auth.uid() = user_id);

create index if not exists accounts_user_id_idx on accounts (user_id);
