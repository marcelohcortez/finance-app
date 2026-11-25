-- A per-coin history of quantity changes over time, written only when the quantity actually
-- changes (not every sync run, and never on a price-only change) - so Marcelo can query "how much
-- BTC did I hold on date X" directly from the DB later, without the app needing to build a UI for
-- it. One row per coin per change, never a summed/combined total across coins.
create table if not exists crypto_balance_history (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households (id) on delete cascade,
  account_id uuid not null references accounts (id) on delete cascade,
  asset_symbol text not null,
  quantity numeric(20, 8) not null,
  recorded_at timestamptz not null default now()
);

alter table crypto_balance_history enable row level security;

create index if not exists crypto_balance_history_account_id_idx on crypto_balance_history (account_id, recorded_at desc);
create index if not exists crypto_balance_history_household_id_idx on crypto_balance_history (household_id);

create policy "Crypto balance history is household-scoped select" on crypto_balance_history
  for select using (is_household_member(household_id));
