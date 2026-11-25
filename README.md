# Morrow

Morrow is a personal finance dashboard: it pulls real bank and crypto balances/transactions
into one place, tracks manually-entered investments and bills, and gives a single view of
"usable money / invested / total capital" across everything you own. It's a single person's
(or household's) private tool, not a multi-tenant SaaS product — built to run under one
Supabase project and one Vercel deployment that you own.

It also exposes itself as a **remote MCP server**, so an AI assistant (e.g. Claude) can be
connected to it as a tool, authenticated through a built-in OAuth 2.0 authorization server.

> This README describes the app as it exists in this repo. If you're adapting it for your own
> use, read "Adapting this for yourself" near the end before you start changing things.

## Project structure

This repo has one real application, `finance-app-web/`, deployed as a single Vercel project.
Everything else at the repo root is documentation.

```
finance-app/
├── finance-app-web/            the actual app — see below
├── README.md                   this file
├── SUPABASE_SETUP.md           creating the Supabase project, running migrations, auth
├── ENABLE_BANKING_SETUP.md     connecting a bank account (PSD2/Enable Banking), generically
├── MCP_SETUP.md                the MCP/OAuth server: tools exposed, security model
├── NEXT_STEPS.md                checklist for taking a fresh clone to a working deployment
├── CONTEXT.md                   domain terminology (investments, strategies, etc.)
└── docs/                        older planning documents, kept for history
```

```
finance-app-web/
├── client/src/
│   ├── pages/            Home (the dashboard), Login, Privacy, Terms, OAuthAuthorize, NotFound
│   ├── components/       SettingsView (connections/household/admin), AdminView, shared UI (components/ui)
│   ├── contexts/         AuthContext, ProfileContext, ThemeContext
│   ├── hooks/             useFinanceData, useCurrencyFormatter, etc.
│   └── lib/
│       ├── data/          typed Supabase data-access functions (accounts, bills, transactions, investments, connections, household)
│       ├── dashboardCalculations.ts   derived totals shown on the dashboard
│       └── currency.ts, finance.ts, supabase.ts
├── api/                  Vercel serverless functions (see below)
├── server/               local dev server entry point (Express, wraps the Vite build for `pnpm start`)
├── shared/                constants shared between client and server
├── supabase/migrations/   every schema change, as numbered, ordered SQL files
└── vercel.json            build config, `.well-known` rewrites, the daily sync cron
```

### `api/` — serverless functions

Deliberately kept to a small, fixed number of files: the Vercel Hobby plan caps a deployment at
12 serverless functions, so related routes are consolidated behind a single dynamic-segment file
that dispatches on an `action`/`id` path segment and HTTP method, rather than one file per route.

| Path | Purpose |
|---|---|
| `api/mcp.ts` | The MCP server endpoint itself (tools for reading/writing finance data) |
| `api/oauth/*` | OAuth 2.0 authorization server backing the MCP connector (`register`, `approve`, `token`, `client/[clientId]`) |
| `api/well-known/*` | OAuth discovery documents |
| `api/connections/[action].ts` | Bank connection flows: start/callback for Enable Banking, the ASPSP lookup, disconnect, and the manual "Sync now" button (household-scoped, separate from the cron) — see `ENABLE_BANKING_SETUP.md` |
| `api/cron/sync-accounts.ts` | Scheduled job (3x/day, see `vercel.json`'s `crons`) that syncs every active bank/crypto connection across every household |
| `api/admin/users.ts` | Household member management |
| `api/_lib/` | Shared server-only logic: `enablebanking.ts`, `coinbase.ts`, `syncAccounts.ts`, `secretBox.ts` (encryption), `auth.ts`, `mcp.ts`, `oauth.ts`, `supabaseAdmin.ts` |

### Data model, briefly

Supabase/Postgres, with row-level security scoped to household membership
(`is_household_member(household_id)`), not just `auth.uid()` — multiple people in the same
household share one financial picture. Core tables: `accounts`, `transactions`, `bills`,
`investments`, `categories`; bank/crypto sync adds `external_connections` and
`external_account_links`; OAuth adds `oauth_clients`/`oauth_codes`/`oauth_tokens`. Full detail is
only in the migrations themselves (`finance-app-web/supabase/migrations/`, numbered and ordered)
— that's the source of truth, not this README.

## Tech stack

- **Frontend:** React 19 + TypeScript, Vite, Tailwind, Radix UI primitives, `wouter` for routing
- **Backend:** Vercel serverless functions (`@vercel/node`), a thin Express server locally
- **Database/auth:** Supabase (Postgres + RLS + email/password auth)
- **Testing:** Vitest
- **Package manager:** pnpm

## Running it locally

```bash
pnpm install
cp finance-app-web/.env.example finance-app-web/.env   # fill in your own values — see below
pnpm dev
```

`pnpm test`, `pnpm check` (typecheck), and `pnpm format` all work the same way. Full
first-time setup (Supabase project, migrations, env vars, deploying to Vercel) is in
`NEXT_STEPS.md`, with the Supabase-specific detail in `SUPABASE_SETUP.md`.

## Environment variables

See `finance-app-web/.env.example` for the authoritative, currently-used list with inline
explanations of what each one is for — this README won't duplicate it (and risk going stale).
In short, you'll need: Supabase project credentials, an Enable Banking application (only if you
want real bank connections — see `ENABLE_BANKING_SETUP.md`), a Coinbase CDP API key (only for
crypto), a self-generated encryption key for stored bank session references, and a
self-generated cron secret. Nothing in `.env.example` or this repo contains a real secret —
every value is blank or a placeholder.

## Adapting this for yourself

This app was built for one specific person's accounts and banks. If you're cloning it to run
your own instance:

1. **Supabase and Vercel projects are yours to create** — nothing here is shared infrastructure;
   follow `SUPABASE_SETUP.md` and `NEXT_STEPS.md` end to end with your own accounts.
2. **The bank connect list is hardcoded and specific to one person's banks** —
   `BANK_OPTIONS` in `client/src/components/SettingsView.tsx` lists exactly the banks one
   household connects to. Replace it with your own, following `ENABLE_BANKING_SETUP.md` (don't
   guess a bank's exact name — look it up via the `/api/connections/aspsps` endpoint it
   describes).
3. **Coinbase/crypto sync is wired to one static key and one household** —
   `COINBASE_HOUSEHOLD_ID`/`COINBASE_OWNER_USER_ID` in the env vars control who crypto balances
   get attributed to. There's no per-user crypto connection flow (unlike banks); if you need
   that, it'd need building.
4. **Privacy/Terms pages are placeholders for Enable Banking's app-review requirements**, not
   real legal documents — `client/src/pages/Privacy.tsx` and `Terms.tsx` need your own actual
   content before you rely on them for anything beyond satisfying that review.
5. **The MCP/OAuth server assumes you're the only user connecting an AI assistant to it** — read
   `MCP_SETUP.md`'s "Security notes" section before exposing it further than that.
6. **Nothing here currently has automated CI** — tests (`pnpm test`) and the typecheck
   (`pnpm check`) are run manually; wire them into GitHub Actions or similar if you want that.

Beyond those project-specific points, the household/account/transaction/bill/investment model
itself is generic personal-finance data — it isn't tied to any particular bank or person beyond
the items above.
