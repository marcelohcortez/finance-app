-- Where a manually-tracked investment was bought (e.g. Nordnet, Revolut, Coinbase, or any other
-- name typed in). Free text rather than an enum so a new broker needs no migration. Nullable:
-- existing rows and anything entered without a platform simply show nothing.
alter table investments add column if not exists platform text;
