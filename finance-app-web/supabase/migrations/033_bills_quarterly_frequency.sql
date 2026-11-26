-- Bills can be tagged quarterly (every three months), alongside once, weekly, monthly and yearly.
alter table bills drop constraint if exists bills_frequency_check;
alter table bills add constraint bills_frequency_check
  check (frequency in ('once', 'weekly', 'monthly', 'quarterly', 'yearly'));
