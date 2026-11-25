-- Logs every account sync attempt (the scheduled cron, or the Settings page's manual "Sync now"
-- button), so the UI can show "synced N times today". The real constraint on sync frequency isn't
-- Vercel's cron schedule - it's that PSD2 banks themselves rate-limit background (non-PSU-present)
-- pulls to a handful of times a day, enforced on their end regardless of what we schedule. This
-- lets Marcelo see how close he is to that in practice, instead of guessing. Written only by
-- supabaseAdmin (service role); no insert/update/delete policy for the authenticated role.
create table if not exists account_sync_log (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households (id) on delete cascade,
  triggered_by text not null check (triggered_by in ('cron', 'manual')),
  synced_at timestamptz not null default now()
);

alter table account_sync_log enable row level security;

create policy "Sync log is household-scoped select" on account_sync_log
  for select using (is_household_member(household_id));

create index if not exists account_sync_log_household_id_synced_at_idx on account_sync_log (household_id, synced_at desc);
