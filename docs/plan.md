# Finance Tracker App - Complete Plan

## Implementation Status (as of 2026-11-20)

This section is the source of truth for what's actually built vs. what this
document merely plans. Update it whenever real progress is made — don't let
it drift the way the old `SUPABASE_SETUP.md` did.

### Done

- **Version control**: git repo initialized at the project root (there was
  none before). Current state committed.
- **Database schema**: SQL migrations for `accounts`, `categories`,
  `transactions`, `bills`, `investments`, `strategy_profiles`, and
  `financial_tips` live in `finance-app-web/supabase/migrations/`, each with
  row-level security scoped to `auth.uid()`. A trigger seeds default
  categories for every new user. **Not yet run against a real project** —
  see "Blocked / needs Marcelo" below.
- **Supabase client**: `@supabase/supabase-js` added; `client/src/lib/supabase.ts`
  reads `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` from env (see
  `.env.example`) and throws a clear error if they're missing.
- **Auth**: email/password sign-in/sign-up/sign-out via `AuthContext`
  (`client/src/contexts/AuthContext.tsx`) and a `/login` page. The dashboard
  route now redirects to `/login` when signed out. Untested against a live
  project.
- **Typed data-access layer**: `client/src/lib/data/{accounts,categories,
  bills,transactions,investments}.ts` — plain async functions wrapping
  Supabase queries, matching the migration schema. Not yet consumed by the
  UI.
- **Tests**: `vitest.config.ts` + a `test` script; 32 unit tests covering the
  data-access layer (via a mocked Supabase client) and the pure calculation
  helpers in `client/src/lib/finance.ts`. `tsc --noEmit` and `pnpm test` are
  both clean.
- **Docs**: `SUPABASE_SETUP.md` rewritten to match what's actually been
  built (it used to describe Edge Functions/cron jobs that were never
  implemented).
- **MCP server + OAuth (built, unverified)**: a remote MCP server lives at
  `finance-app-web/api/mcp.ts`, deployable as Vercel serverless functions, so
  Claude (or any MCP client) can read/write finance data without this
  machine needing to be on. Auth is full OAuth 2.1 with mandatory PKCE
  (S256) and RFC 7591 dynamic client registration (`finance-app-web/api/oauth/`),
  modeled on the same pattern already proven in the `todo-app` ("keeptrack")
  project. Four new migrations (`009`–`012`) add `oauth_clients`,
  `oauth_codes`, `oauth_tokens`, and a Postgres-backed rate limiter. The
  consent screen (`/oauth/authorize`) and a connected-apps panel (`/settings`)
  reuse the existing Supabase session — no separate login system was built.
  18 MCP tools cover accounts/transactions/bills/investments (list/create/
  update/delete) plus `get_financial_summary`. 19 + 8 new unit tests (OAuth
  logic + JSON-RPC dispatch, mocked DB) all pass; `tsc --noEmit` is clean.
  See `MCP_SETUP.md`. **Not yet tested end-to-end**: this needs both a live
  Supabase project (below) and a public HTTPS deployment (Vercel), since
  OAuth redirect URIs and discovery documents can't work against localhost
  for a client like claude.ai.

### Missing / not started

- **A real Supabase project.** Nothing above has touched a live backend —
  migrations haven't been run anywhere yet.
- **A deployment of `finance-app-web` to Vercel.** Required for the MCP/OAuth
  work above to be reachable by claude.ai at all; `vercel.json` exists but
  the project has never actually been deployed or test-built on Vercel.
- **`Home.tsx` still renders mock data** from `client/src/lib/finance.ts`
  (hardcoded accounts/bills/investments/transactions, resets on reload).
  Wiring it to the data-access layer above is the next concrete step, and is
  being deliberately held until there's a live project to test against.
- **Live price feeds** (CoinGecko/Yahoo Finance) — `investments.current_price`
  has no automatic updater.
- **Financial tips as a server-side job** — tip logic today is entirely
  client-side in `Home.tsx`'s `TipsView`.
- **Add-account / add-bill / add-position UI flows** — the buttons exist in
  `Home.tsx` but just show a "coming soon" toast; they don't call the data
  layer yet.
- **Mobile app** (React Native/Expo) — not started.
- **Vercel deployment, Playwright E2E tests, Jest/RTL component tests,
  CI pipeline** — none of this exists yet (Vitest replaces Jest for the unit
  tests that do exist).
- **Revolut/Nordea/Coinbase integrations, monthly snapshots,
  external_connections table** — future-iteration items per Phase 5/6 below;
  intentionally out of scope for the current foundation work.
- **Known plan deviation**: the per-investment "daily % change" shown in the
  current mock UI has no real data source (no price-history table exists),
  so it can't be carried over as-is once real data replaces the mock — this
  will need a decision (drop it, or add price history) when `Home.tsx` gets
  rewired.
- **Housekeeping**: the repo still has ~130 leftover macOS `.DS_Store`/`._*`
  files (harmless, already gitignored, but not deleted — a bulk delete was
  blocked by the permission system and needs Marcelo's direct approval).

### Blocked / needs Marcelo

1. Create a Supabase project and run the migrations (now `001`–`012`) — see
   `SUPABASE_SETUP.md` for the exact steps.
2. Hand over the project's URL + anon key so `finance-app-web/.env` can be
   filled in (copy from `.env.example`), plus the service-role key for the
   new server-only `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` vars.
3. Deploy `finance-app-web` to Vercel and set its environment variables —
   see `MCP_SETUP.md` for the full checklist and what to test afterward.
4. Approve the macOS junk-file cleanup (or grant a standing permission for
   it) if it's still wanted.

## Architecture Overview

```
                         ┌─────────────┐
React Native (Expo) ────┤             │
                         ├── Supabase  │ ──► Vercel (web deploy)
React + Vite (Web) ─────┤ (PostgreSQL│
                         │  Auth/Fns)  │
                         └─────────────┘
                                │
                    ┌───────────┼───────────┐
                    ▼           ▼           ▼
                 Manual      Stripe FC    Coinbase API
               Entry Mode   Revolut/Nordea   Crypto prices
```

## Tech Stack & Cost

| Layer | Choice | Cost | Why |
|-------|--------|------|-----|
| Mobile | React Native (Expo) | Free | Single codebase, easy Android builds via Expo EAS |
| Web | React + Vite | Free | Fast dev server, simple bundler |
| Backend/DB/Auth | Supabase Free tier | Free | PostgreSQL 500MB + Auth + Edge Functions (500k/mo) + Realtime (2M msgs/mo) + Storage 1GB |
| Charts | Recharts (web) / react-native-chart-kit (mobile) | Free | Lightweight and visual |
| E2E Tests | Playwright | Free | Industry standard |
| Component Tests | Jest + React Testing Library | Free | Works with Vite and Expo |
| Web Deployment | Vercel Free tier | Free | 10k builds/mo, perfect for Vite |
| Mobile Build | Expo EAS Free tier | Free | Managed Android builds |

### Supabase Free Tier Coverage

Everything you need is included in the free tier:
- **PostgreSQL**: 500MB database (more than adequate for personal finance)
- **Authentication**: Email/password login, unlimited users
- **Edge Functions**: 500k invocations/month (for crypto price updates, financial tips engine)
- **Realtime**: 2M messages/month (live balance sync across devices)
- **Storage**: 1GB for receipts and profile images
- **Caveat**: Free projects pause after 1 week of inactivity — you'll need to open the Supabase dashboard once per week to keep it alive

## Database Schema

```sql
-- Users table (auto-managed by Supabase Auth)
-- Profiles extended from auth.users

-- Accounts: where money lives
accounts (
  id UUID PK,
  user_id UUID FK -> auth.users,
  name TEXT (e.g., "Main Nordea Account", "Revolut Wallet", "Bitcoin Wallet"),
  type TEXT ('bank', 'crypto', 'credit_card', 'loan'),
  currency TEXT ('EUR', 'USD'),
  current_balance DECIMAL,  -- manually set or synced
  institution TEXT (e.g., "Nordea", "Revolut", "Coinbase"),
  created_at TIMESTAMP
)

-- Categories for expense tagging
categories (
  id UUID PK,
  user_id UUID FK,
  name TEXT ('housing', 'groceries', 'study', 'gaming', 'leisure', etc.),
  icon TEXT,
  color TEXT,
  type TEXT ('expense', 'income')
)

-- Transactions (all money movements)
transactions (
  id UUID PK,
  user_id UUID FK,
  account_id UUID FK -> accounts,
  category_id UUID FK -> categories,
  amount DECIMAL,
  direction TEXT ('credit' or 'debit'),
  description TEXT,
  date TIMESTAMP,
  synced BOOLEAN DEFAULT false,  -- true when pulled from external API
  created_at TIMESTAMP
)

-- Recurring bills/payments
bills (
  id UUID PK,
  user_id UUID FK,
  account_id UUID FK -> accounts,
  name TEXT (e.g., "Klarna", "Amex", "Daughter's School"),
  amount DECIMAL,
  frequency TEXT ('weekly', 'monthly', 'yearly'),
  due_date DATE,
  paid BOOLEAN DEFAULT false,
  paid_date DATE,
  rolled_over_amount DECIMAL DEFAULT 0,  -- if unpaid, amount carries to next month
  next_due_date DATE,
  created_at TIMESTAMP
)

-- Investments tracking (for crypto and other investments)
investments (
  id UUID PK,
  user_id UUID FK,
  account_id UUID FK -> accounts,
  asset_type TEXT ('bitcoin', 'ethereum', 'stock', etc.),
  asset_symbol TEXT ('BTC', 'ETH', 'SNOW', etc.),
  quantity DECIMAL,  -- how much you own
  purchase_price DECIMAL,  -- price when bought
  purchase_date TIMESTAMP,
  current_price DECIMAL,  -- updated from API
  current_value DECIMAL,  -- quantity * current_price
  unrealized_gain_loss DECIMAL,  -- current_value - (quantity * purchase_price)
  last_price_update TIMESTAMP,
  created_at TIMESTAMP
)

-- Financial strategy profiles
strategy_profiles (
  id UUID PK,
  user_id UUID FK,
  name TEXT ('Bitcoin Investor: Buy & HODL'),
  rules JSONB,  -- e.g., {action: 'sell_5_percent_when_up', rebuy_threshold: 'dropped_10_percent'}
  created_at TIMESTAMP
)

-- Monthly snapshots (for historical tracking)
monthly_snapshots (
  id UUID PK,
  user_id UUID FK,
  year INTEGER,
  month INTEGER,
  total_income DECIMAL,
  total_expenses DECIMAL,
  total_bills DECIMAL,
  bills_paid DECIMAL DEFAULT 0,
  bills_unpaid DECIMAL,
  net_balance DECIMAL,  -- income - expenses - bills_paid
  accounts_snapshot JSONB,  -- snapshot of all account balances at month end
  investments_snapshot JSONB,
  created_at TIMESTAMP
)

-- Financial tips generated for the user
financial_tips (
  id UUID PK,
  user_id UUID FK,
  tip_type TEXT ('spending_alert', 'bill_reminder', 'crypto_opportunity', 'suggestion'),
  title TEXT,
  message TEXT,
  priority TEXT ('low', 'medium', 'high'),
  is_read BOOLEAN DEFAULT false,
  strategy_rule TEXT,  -- which strategy triggered this tip
  created_at TIMESTAMP
)

-- Connection status for external services
external_connections (
  id UUID PK,
  user_id UUID FK,
  service TEXT ('revolut', 'nordea', 'coinbase'),
  connected BOOLEAN DEFAULT false,
  last_sync TIMESTAMP,
  connection_token_encrypted TEXT,  -- encrypted credentials
  created_at TIMESTAMP
)
```

## Implementation Phases

### Phase 1: Foundation & Auth (Weeks 1-2)

**Goal**: Basic project structure, authentication, and core database working.

**Tasks:**
1. ❌ **Not started** — Initialize Supabase project (create account at supabase.com -> new project -> free tier). Needs Marcelo; see "Blocked / needs Marcelo" above.
2. ✅ **Done** — Database schema written as migrations in `finance-app-web/supabase/migrations/`. ⚠️ Not yet run against a real project (depends on task 1).
3. ✅ **Done** — React + Vite web app already existed before this plan was written.
4. ❌ **Not started** — React Native Expo mobile app.
5. ✅ **Done (web only)** — Supabase JS client installed and wired in `client/src/lib/supabase.ts`. No mobile app exists yet to install it in.
6. ✅ **Done (web only)** — Login/register screens via `AuthContext` + `pages/Login.tsx`. Untested against a live Supabase project.
7. ✅ **Done** — `/` redirects to `/login` when signed out (see `App.tsx`).
8. ❌ **Not started** — Vercel deployment.
9. ❌ **Not started** — Playwright is a devDependency gap; no E2E tests exist.
10. ⚠️ **Partial** — The data-access layer (`client/src/lib/data/`) has unit tests; `AuthContext` itself doesn't yet (would need `@testing-library/react` + jsdom, not currently installed).
11. ⚠️ **Substituted** — Using Vitest instead of Jest (already in the original devDependencies); equivalent tooling, different library.

**TDD Deliverables:**
- Unit tests: Auth context, user session management — ⚠️ partial, see task 10 above
- E2E tests: Login successful, register new user, invalid credentials rejected — ❌ not started

### Phase 2: Manual Entry Core (Weeks 3-5)

**Goal**: Core functionality — manually set and track all account balances.

**Tasks:**
1. Build dashboard layout (both web and mobile) with summary cards:
   - Total assets across all accounts
   - Monthly income vs expenses
   - Quick access buttons
2. Implement account management screens:
   - Add/edit/delete accounts (name, type, currency, institution, current balance)
   - Pre-filled institutions: Nordea, Revolut, Coinbase
3. Implement expense/income tracking:
   - Add transaction with amount, category, description, date
   - Edit/delete transactions
   - Filter by account, category, date range
4. Set up default categories: housing, groceries, study, gaming, leisure, transport, utilities, healthcare, savings, salary, freelance, other
5. Build bills tracker:
   - Add recurring bills (name, amount, frequency, due date)
   - Mark as paid/unpaid
   - If unpaid, carry amount to next month's total using `rolled_over_amount` field
   - Show upcoming bills with countdown
6. Monthly summary calculation:
   - Income - expenses - bills (paid + unpaid) = what you have left / what is missing
   - Net balance display on dashboard
7. Monthly snapshots — auto-generate at month end with all account balances frozen

**TDD Deliverables:**
- Unit tests: Balance calculations, category logic
- Integration tests: Adding/editing transactions updates totals correctly
- E2E tests (Playwright): Full flow — login -> add account -> add transaction -> verify dashboard updates -> add bill -> mark paid -> verify summary

### Phase 3: Visualizations (Weeks 6-7)

**Goal**: Charts and graphs showing financial overview.

**Tasks:**
1. Dashboard chart — pie chart of spending by category (monthly)
2. Line chart — total balance over time
3. Bar chart — income vs expenses per month (last 6/12 months)
4. Investment gain/loss line chart
5. Monthly bill calendar view with paid/unpaid indicators
6. Responsive design for both mobile and web

**TDD Deliverables:**
- Unit tests: Chart data preparation functions
- E2E tests: Verify charts render with correct data

### Phase 4: Financial Tips Engine (Weeks 8-9)

**Goal**: Automated financial advice based on user's spending patterns.

**Tasks:**
1. Rule-based tips engine (Edge Function in Supabase):
   - "You spent X% more on [category] this month"
   - "[Bill name] payment due in N days"
   - "Consider moving X to savings"
   - Average monthly spending analysis
2. Bitcoin/HODL strategy tips:
   - When BTC price goes up X%: suggest selling 5% and taking profits
   - When BTC drops Y% from peak: suggest rebuying with those profits
   - Track average purchase price vs current price
3. Financial health score (0-100):
   - Based on savings rate, bill coverage, spending patterns
4. Push notifications for bills due and unusual spending
5. Tips displayed in-app and optionally sent via email

**TDD Deliverables:**
- Unit tests: Tip generation rules engine
- E2E tests: Verify tips appear with correct conditions triggered

### Phase 5: Data Layer & Polish (Weeks 10-11)

**Goal**: Sync, offline support, and refinement.

**Tasks:**
1. Realtime sync between web and mobile via Supabase Realtime
2. Offline-first architecture (localStorage/cache for when no internet)
3. Biometric login (Face ID / fingerprint — user requested "later" but building foundation now)
4. Profile management (avatar, currency preference)
5. Data export (CSV/PDF)
6. Testing across devices and browsers
7. Performance optimization

**TDD Deliverables:**
- Unit tests: Cache layer, sync logic
- E2E tests: Sync between web and mobile, offline behavior

### Phase 6: Future — Third-Party Integrations (Future Iteration)

> These are NOT implemented in the current build. Steps below are for planning purposes only.

#### Step-by-Step Revolut Integration

1. **Research & Setup**
   - Create account at [Revolut Developer Portal](https://developer.revolut.com/)
   - Apply for API access (sandbox available, production requires business verification)
   - Configure redirect URIs in dashboard
   
2. **Open Banking Route (Preferred)**
   - Sign up for [Stripe Financial Connections](https://stripe.com/financial-connections)
   - Stripe supports EU open banking (PSD2) which covers Nordea and potentially Revolut
   - Install Stripe CLI (`stripe listen --forward-to localhost:3000/webhook`)
   
3. **Backend Implementation**
   - Create Supabase Edge Function for Stripe OAuth flow
   - Store encrypted connection tokens in `external_connections` table
   - Implement webhook handler for balance/transaction updates

4. **Frontend Implementation**
   - "Connect Revolut" button on accounts screen
   - Redirect to Stripe/Revolut OAuth with session token
   - Handle callback and establish sync

5. **Sync Logic**
   - Fetch account balances via Stripe Financial Connections API
   - Fetch recent transactions (last 90 days)
   - Map merchant names to categories using rules engine
   - Update `transactions` table with `synced: true` flag

6. **Testing**
   - Test with sandbox credentials
   - Verify transaction mappings are accurate
   - Handle API rate limits gracefully

#### Step-by-Step Nordea Bank Integration

1. **Open Banking via PSD2 (through Stripe)**
   - Same Stripe Financial Connections setup as above
   - Nordea is a registered PSD2 provider in the EU
   - Users authenticate directly with Nordea's login page (no credentials shared)

2. **Nordea Open Banking API (Alternative Direct Route)**
   - Register at [Nordea Open Banking Developers](https://openbanking.nordea.com/)
   - Apply for merchant ID and credentials
   - Implement OAuth2 authorization code flow
   
3. **Implementation**
   - Same sync infrastructure as Revolut (shared via Stripe)
   - Map Nordea transaction categories to app categories

#### Step-by-Step Coinbase/Crypto Integration

1. **Coinbase Setup**
   - Create developer account at [Coinbase Cloud](https://www.coinbase.com/developer-platform/)
   - Generate API key with read-only permissions
   - Get Commerce ID for portfolio access

2. **Live Price Feeds**
   - Use CoinGecko free API (`api.coingecko.com/api/v3/`) for BTC, ETH prices
   - Or Coinbase Exchange API (`api.coinbase.com`) — free tier available
   - Set up Supabase Edge Function to fetch prices every 60 seconds

3. **Wallet Sync**
   - Install Composio tool integration (COINBASE_LIST_WALLETS already available)
   - OR direct API: GET /v2/users/ME/accounts with user's API key
   - Store wallet balances in `investments` table with `current_price` updates

4. **Portfolio Tracking Implementation**
   - On dashboard: show total crypto value (sum of all holdings at current prices)
   - Show gain/loss per asset and overall portfolio
   - Graph showing portfolio value over time

5. **Bitcoin HODL Strategy Engine**
   - When BTC price increases >= 10% from last purchase average: trigger "Sell 5%" tip
   - Track sell opportunities with a running average and current delta
   - When price drops below threshold after selling: trigger "Rebuy" tip with those proceeds

#### Step-by-Step ServiceNow (SNOW) Integration

1. **ServiceNow API Setup**
   - Use Yahoo Finance API (`finance.yahoo.com`) for real-time SNOW stock prices
   - No special setup required, free tier available
   - Set up Supabase Edge Function to fetch prices every 60 seconds

2. **Stock Price Feeds**
   - Fetch live SNOW price using Yahoo Finance API endpoint
   - Update `investments` table with current price and recalculate value/gain-loss
   - Process price changes to trigger financial tips as needed

3. **Portfolio Tracking Implementation**
   - Maintain ServiceNow positions in investments table with asset_symbol='SNOW'
   - Show gain/loss per stock and total portfolio value
   - Graph showing ServiceNow stock performance over time

4. **ServiceNow Strategy Tips**
   - When SNOW price increases >= 10% from purchase: trigger "Consider selling 5%" tip
   - When SNOW drops below purchase price: trigger "Hold or rebuy" suggestion 
   - Track average purchase price vs current price for ServiceNow

#### Step-by-Step Other Integrations (Klarna, Amex)

1. **Klarna**
   - No public API available for consumers
   - Manual entry as bills with tracking
   - Potential future: Klarna business API if user has merchant account

2. **American Express**
   - Amex Open Bank (US only) — limited availability in EU
   - Best option: Stripe Financial Connections (supports Amex for balances/transactions)
   - Manual entry fallback for current implementation

## Project Structure

```
finance-app/
├── finance-app-web/          # React + Vite web app
│   ├── src/
│   │   ├── components/       # Reusable UI components
│   │   ├── pages/            # Page views (Login, Dashboard, Accounts, etc.)
│   │   ├── context/          # AuthContext, DataContext
│   │   ├── hooks/            # Custom hooks (useBalance, useTransactions)
│   │   ├── utils/            # Helpers, formatters, calculators
│   │   ├── tests/            # Jest + React Testing Library unit tests
│   │   └── App.jsx
│   ├── public/
│   ├── playwright/           # Playwright E2E tests
│   ├── index.html
│   ├── vite.config.js
│   ├── package.json
│   └── vercel.json           # Vercel deployment config
│
├── finance-app-mobile/       # React Native (Expo) mobile app
│   ├── src/
│   │   ├── components/
│   │   ├── screens/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── utils/
│   │   └── App.tsx
│   ├── tests/                # Jest tests for mobile
│   ├── app.json
│   ├── package.json
│   └── eas.json              # Expo Application Services config
│
├── supabase/                 # Supabase migrations & configurations
│   └── migrations/           # SQL migration files
│       ├── 001_create_accounts.sql
│       ├── 002_create_categories.sql
│       ├── 003_create_transactions.sql
│       ├── 004_create_bills.sql
│       ├── 005_create_investments.sql
│       └── 006_create_tips.sql
│
├── docs/                     # Documentation
│   └── plan.md               # This document
│
└── README.md                 # Project overview and setup instructions
```

## Key Features Summary

- **Authentication**: Username/email + password only (biometrics later)
- **Dashboard**: Overview of total assets, monthly income/expenses, upcoming bills, financial health score
- **Manual Entry Phase 1**: All account balances entered manually (Nordea, Revolut, Crypto amounts set by user)
- **Expense Tagging**: Category-based with pie chart visualization
- **Bills Tracker**: Recurring payments (Klarna, Amex, school fees) with rollover of unpaid amounts to next month
- **Monthly Summary**: Income - expenses - bills = what you have left or what is missing
- **Live Crypto Prices**: Integrated CoinGecko/Coinbase API for BTC/ETH values and gain/loss
- **ServiceNow Stock Tracking**: Track SNOW shares with live price updates, gain/loss calculation (3.45160845 shares bought at $144.87/share on August 28th)
- **Financial Tips**: Rule-based suggestions including Bitcoin HODL strategy ("sell 5% when up X%, rebuy when price drops")
- **Cross-Platform**: Same data via Supabase, works on phone (React Native) and browser (React + Vite on Vercel)
- **Testing**: TDD approach — unit tests (Jest), integration tests, E2E tests (Playwright for web)
- **Future Integrations**: Revolut/Nordea via Stripe Financial Connections, Coinbase API for crypto wallets
