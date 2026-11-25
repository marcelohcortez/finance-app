# Connecting a bank account via Enable Banking

This explains how Morrow's bank-connection feature works in general, and how to add or remove
a bank. It's written to apply to anyone running this app, not just the original connected
accounts — see `BANK_CONNECTIONS_RESEARCH.md` for the project-specific research history behind
these decisions (not tracked in git, local only).

## What this is

Morrow connects to real banks through **Enable Banking**, a licensed PSD2 **Account Information
Service** (AIS) aggregator. PSD2 is the EU regulation that lets you grant a third-party app
read-only access to your own bank accounts, without the bank needing to give out a personal API
key. Enable Banking is the regulated intermediary between Morrow and the bank itself.

Two things follow from that:

- **It's read-only.** Morrow never initiates payments or moves money. Only the Payment
  Initiation (PIS) side of Enable Banking's API would do that, and this app never calls it.
- **It only exposes what the bank itself exposes over PSD2.** Account balances and a
  transaction list, in whatever shape the bank reports them. Some banks report less than you'd
  expect — see "Known limits" below before assuming a new bank will give you everything you
  want from it.

## One-time setup: registering an Enable Banking application

1. Sign up at [enablebanking.com](https://enablebanking.com) (free, just an email).
2. Create an application. It starts in **sandbox** mode — good enough for local testing, but
   banks won't actually be reachable for real until you request **production** access, which
   requires:
   - A **Privacy Policy** URL and a **Terms of Service** URL, both publicly reachable without
     login (Enable Banking's review opens them unauthenticated). This repo ships
     `client/src/pages/Privacy.tsx` and `Terms.tsx` as public, unauthenticated routes for
     exactly this — adapt the text to your own situation before relying on them for anything
     legally meaningful.
   - Linking at least one real account to the sandbox app first, or paying for activation.
3. Generate an RSA keypair for the application (Enable Banking's own key-generation button in
   the dashboard can silently fail — if you get a "wrong signature" error later, generate the
   keypair yourself instead, e.g. `openssl genrsa -out eb_private.pem 2048`, and paste only the
   **public** key into Enable Banking's dashboard).
4. Note the **application ID** and keep the **private key** PEM somewhere safe — these become
   `EB_APPLICATION_ID` and `EB_PRIVATE_KEY`.

## Environment variables

All of these are server-only (used by `api/_lib/enablebanking.ts` and
`api/connections/[action].ts`), never exposed to the browser. See `.env.example` for the full,
current list with inline comments; the Enable Banking-specific ones are:

| Variable | What it is |
|---|---|
| `EB_APPLICATION_ID` | Your application's ID from the Enable Banking dashboard |
| `EB_PRIVATE_KEY` | The full RSA private key PEM for that application, newlines intact |
| `EB_API_BASE` | Optional override; defaults to `https://api.enablebanking.com` |
| `EB_REDIRECT_BASE_URL` | This app's own public URL, e.g. `https://your-app.vercel.app` |
| `EB_STATE_SECRET` | A random string you generate yourself (`openssl rand -base64 32`) used only to HMAC-sign the OAuth-style `state` parameter — never sent to Enable Banking |
| `CONNECTION_SECRETS_KEY` | AES-256-GCM key (base64, 32 bytes) used to encrypt the bank session reference before it's stored in Supabase — see "Why session references are encrypted" below |

## Adding a bank to the connect list

The UI's bank picker is a small hardcoded list (`BANK_OPTIONS` in
`client/src/components/SettingsView.tsx`) of `{ label, aspspName, aspspCountry }`. Enable
Banking calls a bank an **ASPSP** (Account Servicing Payment Service Provider), and its exact
name string often doesn't match the bank's public branding — e.g. Novo Banco's real ASPSP name
is `"novobanco"` (lowercase, one word), not "Novo Banco".

**Never guess the name.** Look it up first:

```
GET /api/connections/aspsps?country=<ISO country code>
```

This calls Enable Banking's own `/aspsps` endpoint and returns the exact `name` + `country` pairs
available for that country (handled by `handleListAspsps` in `api/connections/[action].ts` — no
auth required, since it's just public bank-list data, nothing account-specific). Use the exact
string it returns in `aspspCountry`/`aspspName`, add an entry to `BANK_OPTIONS`, and the existing
connect flow handles the rest.

## The connect flow, end to end

1. User picks a bank in Settings → the client calls `POST /api/connections/enablebanking` with
   `{ aspspName, aspspCountry }`.
2. The server signs a short-lived, HMAC-signed `state` value (so the redirect step below can be
   trusted despite carrying no `Authorization` header) and calls Enable Banking's
   `startAuthorization`, which returns a redirect URL to the bank's own consent page.
3. User authenticates with their bank and approves the requested accounts.
4. The bank redirects back to `GET /api/connections/enablebanking?code=...&state=...`. The
   server verifies `state`, exchanges `code` for a session, and stores one row in
   `external_connections` (the session reference, encrypted) plus one row per linked account in
   `external_account_links`.
5. A scheduled job (`api/cron/sync-accounts.ts`) calls `syncAllConnections()`, which fetches
   balances/transactions for every `active` connection (across every household) and upserts them
   into `accounts`/`transactions`. See "Sync frequency" below for how often, and why.

## Sync frequency

`vercel.json`'s `crons` array runs the sync job **3 times a day** (currently ~06:00, ~13:00, and
~19:00 CET — Vercel cron schedules are plain UTC and don't shift for daylight saving, so the
actual local time drifts by an hour between summer and winter). It's 3 *separate* cron entries,
each a "once per day at a fixed time" expression, not one expression that fires 3 times — **the
Vercel Hobby plan rejects any single cron expression that would fire more than once a day** at
deploy time, so more frequent syncing has to be several once-a-day entries instead of a shorter
interval.

There's also a **manual sync**: the Settings page's "Sync now" button calls
`POST /api/connections/sync` (handled by `handleManualSync` in
`api/connections/[action].ts`), authenticated as a normal signed-in user rather than via
`CRON_SECRET`, and scoped to only that user's own household (`syncAllConnections({ householdId,
triggeredBy: "manual" })`) — unlike the cron, which always syncs every household. `GET
/api/connections/sync` returns how many times that household has synced today, read from the
`account_sync_log` table (migration `028`), which every sync attempt — cron or manual, successful
or not — writes a row to.

**Why not just add more crons, or sync on every page load?** PSD2 itself limits this, separately
from anything Vercel enforces. Commission Delegated Regulation (EU) 2018/389, Article 36, is
widely cited as capping an AISP's access to account data **without the PSU (you) actively
present** to a handful of times per 24 hours (commonly cited as 4) — and Enable Banking's API
has a dedicated `ASPSP_RATE_LIMIT_EXCEEDED` error code and returns `429 Too Many Requests` on the
account endpoints, confirming banks enforce *something* on their end regardless of what this app
schedules. A button *you* click while signed in plausibly counts differently (PSU-present, not
subject to that specific cap) than an unattended background cron does, which is why the manual
button is additive rather than just more cron entries — but this isn't guaranteed for every bank,
so the button doesn't pretend otherwise: it shows the day's count so you can judge for yourself,
rather than hard-blocking at a guessed number, and a sync that fails with something
rate-limit-shaped is expected behavior, not a bug to fix.

## Why session references are encrypted

The bank session reference Enable Banking issues is sensitive enough that it's encrypted
(AES-256-GCM) before it's written to `external_connections.provider_session_id_encrypted`. The
actual security property is **key separation**: `CONNECTION_SECRETS_KEY` lives only in Vercel's
environment, never in Supabase — so a Supabase-only compromise doesn't expose usable bank
session references, and a Vercel-only compromise has no database to read from.

## Disconnecting / removing a bank entirely

- **Disconnecting one connection** (keeping the bank in the picker for later): call
  `POST /api/connections/<connection-id>` — `handleDisconnect` in
  `api/connections/[action].ts` closes the session with Enable Banking (best-effort; a
  bank-side session that's already expired is fine) and marks the row `status = 'revoked'`, which
  also excludes it from future `syncAllConnections()` runs.
- **Removing a bank from the app entirely** (not just one connection): disconnect as above,
  then also delete its `external_account_links` row(s) and the corresponding `accounts` row(s) —
  otherwise a stale, frozen balance stays visible on the dashboard forever since nothing re-syncs
  it to zero. Check for references first (`transactions`, `bills`, `investments`,
  `crypto_balance_history` all have an `account_id` foreign key to `accounts`) before deleting.
  Then remove its entry from `BANK_OPTIONS`.

## Known limits (confirmed against real accounts, not assumed)

- **Only what PSD2 AIS actually reports.** Some banks' PSD2 feed doesn't include every account
  type visible in their own app — e.g. Revolut's PSD2 feed only exposed 3 regular accounts, not
  its savings/vault accounts or investment accounts, with no option to select them during
  consent. There's no workaround for this from the aggregator side; it's what the bank chooses
  to expose. Track anything PSD2 can't reach via the manual "Add investment" flow instead.
- **No future-dated or scheduled data.** PSD2 AIS gives you a point-in-time balance and a
  transaction history — never a schedule of upcoming/future payments. This is why Klarna was
  removed from this app entirely (see `BANK_CONNECTIONS_RESEARCH.md`'s 2026-11-25 update): the
  only reason it was connected was to see upcoming installment due dates, and neither PSD2 AIS
  nor any Klarna consumer-facing API exposes that — only a generic balance. If you need
  reminders for a bill-like obligation a bank won't expose a schedule for, use the app's own
  manual Bills feature instead of trying to sync it.
- **Balance types vary by bank.** A bank can report several named balances (e.g. "Interim
  available balance" vs "Accounting balance") that disagree — `pickPrimaryBalance` in
  `api/_lib/syncAccounts.ts` prefers the interim-available figure (the true spendable amount)
  over the closing-booked one, since the latter read 0 on a real account while the former read
  the actual balance. Also watch for a "balance" that's actually a credit-card limit, not real
  funds — the per-account `ignored` flag on `external_account_links` exists for permanently
  excluding an account like that from syncing (deleting the link alone isn't enough; the next
  sync's session recheck would just recreate it, since the account is still part of the bank's
  consent).
- **Field names are snake_case**, not the generic camelCase often shown in third-party
  documentation of the underlying Berlin Group/NextGenPSD2 standard (e.g.
  `transaction_amount`, `booking_date`, `credit_debit_indicator`). Verify the real shape against
  a live response before trusting any mapping code you write against a new bank.
