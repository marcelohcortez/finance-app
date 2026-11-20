-- Financial tips generated for the user (spending alerts, bill reminders, investment strategy notes)
create table if not exists financial_tips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  tip_type text not null check (tip_type in ('spending_alert', 'bill_reminder', 'crypto_opportunity', 'stock_opportunity', 'suggestion')),
  title text not null,
  message text not null,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  is_read boolean not null default false,
  strategy_rule text,
  created_at timestamptz not null default now()
);

alter table financial_tips enable row level security;

create policy "Financial tips are owner-scoped select" on financial_tips
  for select using (auth.uid() = user_id);
create policy "Financial tips are owner-scoped insert" on financial_tips
  for insert with check (auth.uid() = user_id);
create policy "Financial tips are owner-scoped update" on financial_tips
  for update using (auth.uid() = user_id);
create policy "Financial tips are owner-scoped delete" on financial_tips
  for delete using (auth.uid() = user_id);

create index if not exists financial_tips_user_id_idx on financial_tips (user_id);
