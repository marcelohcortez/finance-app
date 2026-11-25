-- numeric(14,2) was designed for fiat/manual entries and silently rounds away crypto precision -
-- confirmed against real synced data: small balances (MATIC, ETH2, DOGE) rounded to 0.00, and
-- TREE's 1056.83592223 was chopped to 1056.84. A sub-cent crypto transaction then also fails the
-- amount > 0 check once rounded. Widened to match investments.quantity's existing numeric(20,8),
-- which was already built with crypto precision in mind.
alter table accounts alter column current_balance type numeric(20, 8);
alter table transactions alter column amount type numeric(20, 8);
