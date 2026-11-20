-- Recurring bills/payments, with unpaid amounts rolling over to next month
create table if not exists bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  account_id uuid references accounts (id) on delete set null,
  name text not null,
  amount numeric(14, 2) not null check (amount >= 0),
  frequency text not null check (frequency in ('weekly', 'monthly', 'yearly')),
  due_date date not null,
  paid boolean not null default false,
  paid_date date,
  rolled_over_amount numeric(14, 2) not null default 0,
  next_due_date date,
  created_at timestamptz not null default now()
);

alter table bills enable row level security;

create policy "Bills are owner-scoped select" on bills
  for select using (auth.uid() = user_id);
create policy "Bills are owner-scoped insert" on bills
  for insert with check (auth.uid() = user_id);
create policy "Bills are owner-scoped update" on bills
  for update using (auth.uid() = user_id);
create policy "Bills are owner-scoped delete" on bills
  for delete using (auth.uid() = user_id);

create index if not exists bills_user_id_idx on bills (user_id);
create index if not exists bills_due_date_idx on bills (due_date);
