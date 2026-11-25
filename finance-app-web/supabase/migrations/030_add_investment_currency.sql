-- Each manually-tracked investment now carries its own currency (purchase_price and current_price
-- are both in it). Existing rows default to USD - that matches how they were entered before this
-- column existed (e.g. ServiceNow's $144.87/share was always a bare USD number).
-- reference_rates holds the value of 1 unit of that currency in each supported display currency
-- (same idea as accounts.reference_prices), refreshed by the price job, so totals can be converted
-- into whichever currency the viewing user prefers.
alter table investments add column if not exists currency text not null default 'USD'
  check (currency in ('SEK', 'BRL', 'EUR', 'USD'));
alter table investments add column if not exists reference_rates jsonb;
