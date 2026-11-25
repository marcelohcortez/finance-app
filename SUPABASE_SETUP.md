# Supabase Setup for Finance App

This replaces the earlier Edge-Functions-based draft of this document, which
described infrastructure that was never built. What follows matches what
actually exists in the repo today: SQL migrations under
`finance-app-web/supabase/migrations/` and a Supabase JS client wired into
the web app's auth and data layer (the dashboard reads real rows from
Supabase, not mock data — see "Current state" at the end).

## 1. Create the Supabase project

1. Go to [supabase.com](https://supabase.com) and create a free account/project.
2. Pick a region close to you and set a database password (save it somewhere
   safe — you won't need it for the app itself, only for direct DB access).
3. Free-tier projects pause after a week of inactivity; open the dashboard
   once in a while to keep it alive.

## 2. Run the migrations

In the Supabase dashboard, open **SQL Editor** and run every file in
`finance-app-web/supabase/migrations/` **in order** — they're numbered
(currently `001` through `030`) specifically so this is unambiguous. If you
have the Supabase CLI installed instead, you can run `supabase link` against
the project and `supabase db push` from `finance-app-web/` to apply all of
them at once. Don't hand-pick a subset: later migrations alter columns and
policies the earlier ones create.

Roughly, in the order they were added:

- **`001`–`008`** — the core finance tables (`accounts`, `categories`,
  `transactions`, `bills`, `investments`, `strategy_profiles`,
  `financial_tips`), each with row-level security, plus a trigger that
  seeds a default set of categories (Housing, Groceries, Salary, etc.) for
  every new user on signup.
- **`009`–`012`** — tables backing the MCP/OAuth server (`oauth_clients`,
  `oauth_codes`, `oauth_tokens`, rate-limit tracking). See `MCP_SETUP.md`.
- **`013`** — a security-advisor fix (pins `search_path` on a
  `SECURITY DEFINER` function).
- **`014`–`017`** — multi-user support: `profiles`, then `households` /
  `household_members` / `household_invites`, with every finance table's RLS
  migrated from a plain `auth.uid()` match to `is_household_member(household_id)`
  — so everyone in the same household shares one financial picture, not
  just one person's own rows. `017` adds a function letting a signed-in user
  look up another user's email, to invite them.
- **`018`** — adds a `category` column to `bills`.
- **`019`–`027`** — real bank/crypto account connections: `external_connections`
  and `external_account_links` (`019`), the encrypted session-reference
  column (`020`–`021`), a stable `external_id` for deduplicating synced
  transactions (`022`–`023`), widened numeric precision so crypto balances
  aren't truncated (`024`), reference exchange rates for converting crypto
  quantities to a display currency (`025`), a crypto balance history table
  (`026`), and a per-account `ignored` flag for permanently excluding one
  linked account from syncing (`027`). See `ENABLE_BANKING_SETUP.md` for how
  this connects to real banks.

Row-level security is scoped to household membership
(`is_household_member(household_id)`, as of `015`+), not just `auth.uid()` —
intentional, so a household can share one view of its finances, not a
limitation to work around.

## 3. Enable email/password auth

In **Authentication → Providers**, make sure Email is enabled (it is by
default). Decide whether you want "Confirm email" on — if it's on, new
users need to click a confirmation link before they can sign in (the app's
sign-up flow already tells them to check their email).

## 4. Get your API keys

In **Settings → API**, copy:

- **Project URL**
- **anon / public key**
- **service_role key** — needed if you're also setting up the MCP server
  (see `MCP_SETUP.md`) or real bank/crypto account connections (see
  `ENABLE_BANKING_SETUP.md`), since the sync cron job and the MCP server
  both read/write across households server-side. Keep it out of anything
  that reaches the browser; it bypasses row-level security entirely.

## 5. Configure the app

In `finance-app-web/`, copy the example env file and fill in the two values
from step 4:

```bash
cp .env.example .env
```

```
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

`.env` is gitignored — it never gets committed. Then run `pnpm dev` and try
creating an account on the `/login` page.

## Current state

What this section used to call "not built yet" has largely shipped since it
was first written — real bank (Nordea, Revolut, Novo Banco, via Enable
Banking/PSD2) and crypto (Coinbase) account syncing exists, `Home.tsx` reads
real rows through the typed data-access layer at `client/src/lib/data/`
(accounts, categories, bills, transactions, investments, connections,
household) rather than mock data, multi-user households are live, and
manually-tracked investments get a live current price (CoinGecko for
crypto, Stooq for stocks, refreshed on the same 3x/day cron as account
syncing — see `api/_lib/prices.ts`) so gain/loss % is real, not frozen at
the purchase price. Each investment carries its own currency (SEK/BRL/EUR/USD,
migration `030`) and is converted into your display currency for totals. What's still genuinely not built:

- **The financial tips engine as a server-side job** — the tip logic still
  lives client-side in `Home.tsx`, computed from whatever data is already
  loaded, rather than running as its own backend process.

A remote MCP server (so an AI assistant like Claude can read/write this data
directly) is built and working — see `MCP_SETUP.md`.
