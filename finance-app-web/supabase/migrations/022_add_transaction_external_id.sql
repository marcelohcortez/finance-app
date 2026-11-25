-- The sync job (api/cron/sync-accounts.ts) runs on a schedule and needs to avoid re-inserting the
-- same transaction every run. external_id holds the provider's own transaction id (Coinbase's
-- `id`, Enable Banking's transactionId) - the unique index (scoped to non-null values only, so
-- manually-entered transactions with no external_id aren't affected) is what makes upserts
-- idempotent.
alter table transactions add column if not exists external_id text;
create unique index if not exists transactions_account_external_id_idx
  on transactions (account_id, external_id) where external_id is not null;
