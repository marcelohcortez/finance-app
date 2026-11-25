-- A manually-logged entry can exist before it's been paid from any account (e.g. something owed to
-- Klarna) - the account gets attached later by editing it. Bills already allowed a null account.
alter table transactions alter column account_id drop not null;
