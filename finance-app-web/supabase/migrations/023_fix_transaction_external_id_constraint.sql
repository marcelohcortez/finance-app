-- Migration 022's partial unique index (`where external_id is not null`) doesn't match a plain
-- `ON CONFLICT (account_id, external_id)` clause - Postgres requires the conflict target to
-- match an index's predicate exactly (or have none), and the sync job's upsert doesn't repeat the
-- WHERE clause, which it can't (that's not valid ON CONFLICT syntax from a client library). A
-- real (non-partial) UNIQUE constraint works instead: standard SQL null semantics already permit
-- any number of (account_id, NULL) rows - two columns are only considered a duplicate when both
-- are non-null and equal - so manually-entered transactions (external_id always null) are
-- unaffected, same as the partial index intended.
drop index if exists transactions_account_external_id_idx;
alter table transactions add constraint transactions_account_external_id_key unique (account_id, external_id);
