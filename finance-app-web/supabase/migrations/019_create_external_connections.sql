-- Bank/crypto connections (Enable Banking for PSD2 banks, Coinbase OAuth2 for crypto) - schema
-- only, per BANK_CONNECTIONS_RESEARCH.md §7.1. No client code calls these yet; that lands once
-- the Enable Banking aspsps check and Coinbase OAuth2 app registration are both done.

create table if not exists external_connections (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households (id) on delete cascade,
  provider text not null check (provider in ('enablebanking', 'coinbase')),
  institution_name text,
  status text not null default 'pending' check (status in ('pending', 'active', 'expired', 'revoked')),
  consent_expires_at timestamptz,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists external_account_links (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households (id) on delete cascade,
  connection_id uuid not null references external_connections (id) on delete cascade,
  external_account_id text not null,
  local_account_id uuid references accounts (id) on delete set null,
  raw_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table external_connections enable row level security;
alter table external_account_links enable row level security;

create index if not exists external_connections_household_id_idx on external_connections (household_id);
create index if not exists external_account_links_household_id_idx on external_account_links (household_id);
create index if not exists external_account_links_connection_id_idx on external_account_links (connection_id);

create policy "External connections are household-scoped select" on external_connections for select using (is_household_member(household_id));
create policy "External connections are household-scoped insert" on external_connections for insert with check (created_by = auth.uid() and is_household_member(household_id));
create policy "External connections are household-scoped update" on external_connections for update using (is_household_member(household_id));
create policy "External connections are household-scoped delete" on external_connections for delete using (is_household_member(household_id));

create policy "External account links are household-scoped select" on external_account_links for select using (is_household_member(household_id));
create policy "External account links are household-scoped insert" on external_account_links for insert with check (is_household_member(household_id));
create policy "External account links are household-scoped update" on external_account_links for update using (is_household_member(household_id));
create policy "External account links are household-scoped delete" on external_account_links for delete using (is_household_member(household_id));

-- Lets synced rows coexist with existing manually-entered data instead of replacing it.
do $$
declare
  t text;
begin
  foreach t in array array['accounts', 'transactions', 'investments']
  loop
    execute format(
      'alter table %I add column if not exists source text not null default ''manual'' check (source in (''manual'', ''enablebanking'', ''coinbase''))',
      t
    );
  end loop;
end;
$$;
