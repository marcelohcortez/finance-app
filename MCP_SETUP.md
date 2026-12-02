# MCP server setup (connecting Claude to your finance data)

This lets Claude (in claude.ai, Claude Desktop, or Claude Code) read and
write your accounts, transactions, bills and investments directly, without
your computer needing to be on — the server runs as part of your Vercel
deployment.

It's built as a remote MCP server using the Streamable HTTP transport, with
full OAuth 2.1 + PKCE for authentication (not a pasted API token) — the same
pattern already used in the `todo-app` ("keeptrack") project. See
`docs/plan.md`'s "Implementation Status" section for what's built vs. still
needs testing.

## Prerequisites

Before this can work at all, you need:

1. A real Supabase project with migrations `001`–`012` run (see
   `SUPABASE_SETUP.md`).
2. `finance-app-web` deployed to Vercel with a public HTTPS URL. This is new:
   nothing in this project has been deployed anywhere before now.

OAuth redirect URIs and the `.well-known` discovery documents can't work
against `localhost` for a client like claude.ai, so there's no way to fully
test this before both of the above are done.

## 1. Set environment variables on Vercel

In your Vercel project's settings, set (in addition to the existing
`VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`):

```
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

`SUPABASE_URL` is the same value as `VITE_SUPABASE_URL` — it's repeated under
a plain (non-`VITE_`-prefixed) name so Vite never inlines it into the
browser bundle. **The service-role key bypasses row-level security** and
must only ever live here, never in a `VITE_`-prefixed variable or anywhere
that ships to the browser. Every MCP tool handler filters by `user_id`
explicitly in code instead of relying on RLS, since the service-role key
bypasses it.

Optional:

```
ALLOWED_REDIRECT_HOSTS=   # extra hosts (besides claude.ai/claude.com) allowed as OAuth redirect URIs
PUBLIC_URL=               # overrides the auto-detected base URL, if needed behind a proxy
```

## 2. Deploy

Deploy `finance-app-web` to Vercel as usual (`vercel.json` is already set up
with the build command, output directory, and the rewrites the OAuth
discovery documents need). Note your deployment's URL, e.g.
`https://finance-app-web-alpha.vercel.app`.

## 3. Connect from claude.ai

1. In claude.ai, go to **Settings → Connectors → Add custom connector**.
2. Enter your deployment's MCP URL: `https://<your-domain>/api/mcp`.
3. claude.ai will register itself automatically (dynamic client
   registration) and redirect you to `https://<your-domain>/oauth/authorize`.
4. Sign in to your finance app if prompted, then click **Allow** on the
   consent screen.
5. You're redirected back to claude.ai, now connected.

From Claude Code or Claude Desktop, the same URL can be added as a remote
MCP server in `.mcp.json` / `claude_desktop_config.json` — consult Claude's
own docs for the exact config shape, since it occasionally changes.

## 4. Managing access afterward

Visit `https://<your-domain>/settings` while signed in to see every app
connected via OAuth and revoke access immediately, independent of claude.ai's
own UI.

## What the MCP server can do

18 tools, documented inline via the MCP `tools/list` method and listed in
`finance-app-web/api/_lib/mcp.ts`:

- **Accounts**: `list_accounts`, `create_account`, `update_account`, `delete_account`
- **Categories**: `list_categories`
- **Transactions**: `list_transactions` (filterable by account/category/date), `create_transaction`, `update_transaction`, `delete_transaction`
- **Bills**: `list_bills`, `create_bill`, `update_bill` (including marking paid), `delete_bill`
- **Investments**: `list_investments`, `create_investment`, `update_investment`, `delete_investment`
- **Summary**: `get_financial_summary` — net worth by currency, invested value/cost/gain, bills due within 30 days

Every tool call is scoped to the signed-in user's own rows (`user_id`),
checked explicitly in code on every query, insert, update and delete.

## Security notes

- Authorization codes are single-use and expire after 5 minutes; access
  tokens last 90 days and are revocable any time from `/settings`.
- Both are stored as SHA-256 hashes, never in plaintext.
- PKCE (S256) is mandatory — a leaked authorization code is useless without
  the original code verifier.
- OAuth redirect URIs are allowlisted to `claude.ai`/`claude.com` by default
  (extend via `ALLOWED_REDIRECT_HOSTS`), so a malicious client can't register
  itself and redirect a code to its own server.
- The OAuth register/token endpoints are rate-limited (backed by a Postgres
  function, since serverless functions share no memory between invocations).

## What's not built

- A personal-token shortcut (paste-a-token instead of the OAuth flow) —
  deliberately skipped in favor of the more secure OAuth-only path, given
  this data includes income and payment details.
- Any UI inside `Home.tsx` itself for managing connections — that lives at
  the separate `/settings` route for now.
