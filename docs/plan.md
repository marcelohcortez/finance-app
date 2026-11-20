# Finance Tracker App - Complete Plan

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
1. Initialize Supabase project (create account at supabase.com -> new project -> free tier)
2. Set up database schema (run SQL migrations above)
3. Create React + Vite web app (`npm create vite@latest finance-app-web -- --template react`)
4. Create React Native Expo mobile app (`npx create-expo-app finance-app-mobile`)
5. Install Supabase JS client in both apps (`npm install @supabase/supabase-js`)
6. Implement login/register screens with email + password (Supabase Auth)
7. Set up protected routes (redirect to login if not authenticated)
8. Configure Vercel deployment for web app
9. Write Playwright E2E test for login flow
10. Write unit tests for auth context/provider
11. Configure Jest in both apps

**TDD Deliverables:**
- Unit tests: Auth context, user session management
- E2E tests: Login successful, register new user, invalid credentials rejected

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
