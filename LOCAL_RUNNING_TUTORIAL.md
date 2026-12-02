# Finance App Local Running Tutorial

## Project Overview
This is a finance tracking application that monitors investments (crypto and stocks) with real-time price updates and automated financial tips. The project consists of:
- Frontend: React-based web application using Vite
- Backend: Node.js/Express server (serves the built frontend in production)
- Database/Auth: Supabase (Postgres + email/password auth) — **required**, see step 4 below. The dashboard will not load without it: it throws a clear error if the env vars are missing.

> See `docs/plan.md`'s "Implementation Status" section for what's actually
> built vs. still planned. `Home.tsx` currently renders mock data; the
> Supabase-backed data layer exists but isn't wired into the UI yet. A
> remote MCP server (so Claude can read/write this data directly, see
> `MCP_SETUP.md`) is also built, but needs a Vercel deployment to test —
> it can't be exercised purely locally.

## Prerequisites
- Node.js (v18+ recommended)
- pnpm (if it's not installed globally, run commands via `npx pnpm@10.4.1 <command>` instead — the project pins this version)
- Git

## Setup Instructions

### 1. Install Dependencies
```bash
cd finance-app-web
pnpm install
```

### 2. Understanding the Project Structure
```
finance-app-web/
├── client/          # Frontend code
│   ├── src/         # React application source
│   │   ├── lib/data/    # Supabase-backed data-access layer (not yet wired into the UI)
│   │   └── lib/finance.ts  # Mock data Home.tsx currently renders
│   └── public/      # Static assets
├── server/          # Backend server (Express)
│   └── index.ts     # Main server file
├── supabase/migrations/  # SQL schema + RLS policies
├── package.json     # Project dependencies and scripts
└── vite.config.ts   # Vite configuration
```

### 3. Configure Supabase (required for auth to work)

Follow `SUPABASE_SETUP.md` at the project root, then:

```bash
cp .env.example .env
# fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
```

`.env` is gitignored.

### 4. Running the Application

#### Development Mode
```bash
cd finance-app-web
pnpm dev
```
This starts the dev server at **http://localhost:3000** (configured in `vite.config.ts`; falls back to the next free port if 3000 is busy).

#### Production Build
```bash
cd finance-app-web
pnpm build
```

#### Preview the production build
```bash
cd finance-app-web
pnpm preview
```

## Testing

```bash
cd finance-app-web
pnpm check   # TypeScript, no emit
pnpm test    # Vitest unit tests (currently: lib/data/* and lib/finance.ts)
```

There are no E2E (Playwright) or component-level tests yet.

### Basic Functionality Test
After starting the dev server, open `http://localhost:3000` and verify:
- You're redirected to `/login` if signed out
- No errors in the browser console (other than the intentional "missing env" error if `.env` isn't set up yet)
- Sign-up/sign-in works once a real Supabase project is connected

### Backend Smoke Test
In production mode, the Express server just serves static files:
```bash
curl http://localhost:3000/
```

## Troubleshooting

### Common Issues
1. **"Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY"** — you haven't completed step 3 above. This is expected until a real Supabase project is connected.
2. **Missing dependencies**: run `pnpm install` again.
3. **`pnpm` not found**: use `npx pnpm@10.4.1 <command>` instead of a global `pnpm` install.
4. **Port conflicts**: Vite will pick the next free port automatically; check the terminal output for the actual URL.
5. **Build errors**: clean and rebuild with `pnpm build && pnpm preview`.
