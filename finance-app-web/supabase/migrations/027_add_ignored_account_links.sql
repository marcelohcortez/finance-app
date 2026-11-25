-- Lets a specific external account (e.g. a credit card Marcelo never wants tracked, included in
-- a bank's consent even though he doesn't use it) be excluded from syncing permanently. Deleting
-- the link outright isn't enough - the next sync's session recheck (see syncAccounts.ts) would
-- just treat it as "newly confirmed" and recreate it, since it's still part of the bank consent.
alter table external_account_links add column if not exists ignored boolean not null default false;
