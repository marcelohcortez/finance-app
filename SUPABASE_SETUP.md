# Supabase Setup for Finance App

This replaces the earlier Edge-Functions-based draft of this document, which
described infrastructure that was never built. What follows matches what
actually exists in the repo today: SQL migrations under
`finance-app-web/supabase/migrations/` and a Supabase JS client wired into
the web app's auth and (soon) data layer.

## 1. Create the Supabase project

1. Go to [supabase.com](https://supabase.com) and create a free account/project.
2. Pick a region close to you and set a database password (save it somewhere
   safe — you won't need it for the app itself, only for direct DB access).
3. Free-tier projects pause after a week of inactivity; open the dashboard
   once in a while to keep it alive.

## 2. Run the migrations

In the Supabase dashboard, open **SQL Editor** and run each file in
`finance-app-web/supabase/migrations/` **in order**:

1. `001_create_accounts.sql`
2. `002_create_categories.sql`
3. `003_create_transactions.sql`
4. `004_create_bills.sql`
5. `005_create_investments.sql`
6. `006_create_strategy_profiles.sql`
7. `007_create_financial_tips.sql`
8. `008_seed_default_categories.sql`

Each table has row-level security enabled, scoped to `auth.uid()`, so users
can only ever see their own rows. The last migration adds a trigger that
seeds a default set of categories (Housing, Groceries, Salary, etc.) for
every new user automatically on signup.

If you have the Supabase CLI installed instead, you can run `supabase link`
against the project and `supabase db push` from `finance-app-web/` to apply
all of them at once.

## 3. Enable email/password auth

In **Authentication → Providers**, make sure Email is enabled (it is by
default). Decide whether you want "Confirm email" on — if it's on, new
users need to click a confirmation link before they can sign in (the app's
sign-up flow already tells them to check their email).

## 4. Get your API keys

In **Settings → API**, copy:

- **Project URL**
- **anon / public key**
- **service_role key** — only needed if you're also setting up the MCP
  server (see `MCP_SETUP.md`). Keep it out of anything that reaches the
  browser; it bypasses row-level security entirely.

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

## What's not built yet

- Live crypto/stock price feeds (CoinGecko / Yahoo Finance) — `investments`
  rows have a `current_price` column, but nothing updates it automatically
  yet.
- The financial tips engine as a server-side job — the tip logic today
  lives client-side in `Home.tsx`.
- Revolut/Nordea/Coinbase integrations — still future-iteration items per
  `docs/plan.md`.
- `Home.tsx` itself still renders mock data from `client/src/lib/finance.ts`.
  A typed data-access layer already exists at `client/src/lib/data/` for
  accounts, categories, bills, transactions, and investments — wiring the
  UI to it is the next step once this setup is done.

A remote MCP server (so Claude can read/write this data directly) is built
but needs a live Supabase project plus a Vercel deployment to test — see
`MCP_SETUP.md`.
