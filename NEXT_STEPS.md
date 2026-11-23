# What you need to do before we can test the MCP/OAuth server

This is the consolidated checklist for getting from "code is written" to
"Claude can actually connect to your finance app." Everything referenced
here is already built and committed on branch `feature/mcp-oauth-server`
(commit `f42130b`) — none of it is on `master`.

## 0. Git remote (blocks the push)

This repo has no git remote configured yet, so the branch above only exists
on this machine — it hasn't been pushed anywhere.

- Create a remote (e.g. a new GitHub repository) and give me its URL so I
  can add it and push, **or**
- Push the branch yourself from this machine once a remote exists:
  ```bash
  git remote add origin <your-repo-url>
  git push -u origin feature/mcp-oauth-server
  ```

## 1. Create the Supabase project

Follow `SUPABASE_SETUP.md`:

- Create the project at [supabase.com](https://supabase.com).
- Run migrations `001` through `012` in order, in the SQL Editor (or via
  `supabase db push` if you have the CLI linked).
- Make sure email/password auth is enabled.
- From **Settings → API**, copy:
  - Project URL
  - anon/public key
  - **service_role key** (new — needed for step 4 below; never put this in
    a `VITE_`-prefixed variable)

## 2. Configure the app locally (optional, for local dev)

```bash
cd finance-app-web
cp .env.example .env
```

Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Not required for
the MCP server itself, but needed if you want to run `pnpm dev` and sign up
an account before testing the connector.

## 3. Deploy `finance-app-web` to Vercel

Nothing in this project has been deployed anywhere before now. `vercel.json`
is already set up (build command, output directory, `.well-known` rewrites).

- Create a Vercel project pointing at this repo (once pushed) / this
  directory, with `finance-app-web` as the root if deploying from the
  monorepo root.
- Deploy it and note the resulting HTTPS URL (e.g.
  `https://morrow-finance.vercel.app`).

## 4. Set Vercel environment variables

In the Vercel project's settings:

```
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

Optional:

```
ALLOWED_REDIRECT_HOSTS=   # extra OAuth redirect hosts beyond claude.ai/claude.com
PUBLIC_URL=               # override auto-detected base URL if needed
```

## 5. Sign up on the deployed app

Visit your Vercel URL and create an account — the OAuth consent screen
needs you signed in.

## 6. Connect from claude.ai

1. **Settings → Connectors → Add custom connector**.
2. Enter `https://<your-domain>/api/mcp`.
3. claude.ai registers itself automatically and redirects you to
   `https://<your-domain>/oauth/authorize`.
4. Sign in if prompted, click **Allow**.
5. You're redirected back to claude.ai, connected.

## 7. Manage access afterward

Visit `https://<your-domain>/settings` any time to see connected apps and
revoke access, independent of claude.ai's own UI.

---

Full technical detail (tools list, security model, what's not built) is in
`MCP_SETUP.md`. Supabase-only setup detail is in `SUPABASE_SETUP.md`.
