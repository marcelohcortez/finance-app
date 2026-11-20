-- Transactions: all money movements
create table if not exists transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  account_id uuid not null references accounts (id) on delete cascade,
  category_id uuid references categories (id) on delete set null,
  amount numeric(14, 2) not null check (amount > 0),
  direction text not null check (direction in ('credit', 'debit')),
  description text,
  date timestamptz not null default now(),
  synced boolean not null default false,
  created_at timestamptz not null default now()
);

alter table transactions enable row level security;

create policy "Transactions are owner-scoped select" on transactions
  for select using (auth.uid() = user_id);
create policy "Transactions are owner-scoped insert" on transactions
  for insert with check (auth.uid() = user_id);
create policy "Transactions are owner-scoped update" on transactions
  for update using (auth.uid() = user_id);
create policy "Transactions are owner-scoped delete" on transactions
  for delete using (auth.uid() = user_id);

create index if not exists transactions_user_id_idx on transactions (user_id);
create index if not exists transactions_account_id_idx on transactions (account_id);
create index if not exists transactions_date_idx on transactions (date);
