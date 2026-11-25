-- Crypto accounts store a coin quantity in current_balance (e.g. 0.21996825 BTC), not a currency
-- amount - the dashboard was wrongly formatting that quantity as if it were money in the
-- household's display currency (rounding 0.21996825 BTC to "0.22 SEK"). reference_prices holds
-- the coin's current price per 1 unit, in each currency the app supports (SEK/BRL/EUR/USD - see
-- client/src/lib/currency.ts), so the frontend can show both the real quantity and its converted
-- value, instead of pretending a quantity already is one.
alter table accounts add column if not exists reference_prices jsonb;
