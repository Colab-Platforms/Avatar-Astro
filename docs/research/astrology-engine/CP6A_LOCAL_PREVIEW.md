# CP6A — Palmistry Local Preview (Windows)

Exact steps to run the deterministic Palmistry **standard report** on your own machine. Palmistry is publicly
disabled; this is a **dev-only, fail-closed** preview. Nothing here touches production Neon, deploys, pushes, or
changes pricing. The standard report is **free, deterministic, and makes zero LLM calls**.

> The route is gated by `palmPreviewAllowed` (first middleware in `backend/src/routes/palmReadingRoutes.ts`):
> it returns **404** unless `NODE_ENV=development` **and** `PALMISTRY_LOCAL_PREVIEW=1` **and** the caller is
> loopback. Omit either env var and the endpoint is closed — that is the intended production behaviour.

## 0. Prerequisites
- Node 20+ and npm (the repo builds on Node 24 locally).
- **Docker Desktop** running (only needed for the disposable local Postgres; verify with `docker info`).
- Playwright Chromium already installed (only needed if you also want to run the browser E2E).

## 1. Disposable local database (NEVER production Neon)
From `backend/`, in PowerShell or Git Bash:
```
cd backend
npm run test:db:up        # starts the mybhagya-test-pg container (127.0.0.1:54329)
npm run test:db:init      # prisma db push + custom SQL onto the TEST db only
npm run test:db:verify    # safety + schema parity; assertSafeTestDatabase refuses any cloud URL
```
This database is local-only; the safety guard refuses Neon/Render/remote hosts. Use its URL as `DATABASE_URL`:
`postgresql://postgres:postgres@127.0.0.1:54329/mybhagya_test` (confirm the exact value your scripts print).

## 2. Seed a test user you can sign in as
You need a `USER`-role account. Either register through the normal sign-up flow once the servers are up, or
insert one directly (adjust to your auth: the app expects a hashed password). The simplest path is to register
via the running frontend in step 5.

## 3. Start the backend with the preview gate OPEN
Git Bash:
```
cd backend
NODE_ENV=development PALMISTRY_LOCAL_PREVIEW=1 \
  DATABASE_URL='postgresql://postgres:postgres@127.0.0.1:54329/mybhagya_test' \
  JWT_SECRET='dev-only-secret-change-me' \
  npm run dev          # Express on http://localhost:5000  (API base /api)
```
PowerShell:
```
cd backend
$env:NODE_ENV="development"; $env:PALMISTRY_LOCAL_PREVIEW="1"
$env:DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54329/mybhagya_test"
$env:JWT_SECRET="dev-only-secret-change-me"
npm run dev
```
OpenRouter/Groq/Sarvam keys are **not required** for the standard report (no LLM). Leave them unset.

## 4. Start the frontend
```
cd frontend
npm run dev            # Vite on http://localhost:8081 (falls back to 8082 if 8081 is busy)
# VITE_API_URL defaults to http://localhost:5000/api
```

## 5. Run a report
1. Open `http://localhost:8081/palm-reading`.
2. Sign in (the route enforces `auth("USER")`). Register a test user if you have none.
3. Camera/upload a palm image → the page runs MediaPipe `checkQuality`/`preprocess` locally.
4. **Guided tracing:** trace head / heart / life / fate as visible (undo / reset / confirm / skip-not-visible).
   Only what you trace is submitted — no template lines, no fabricated characteristics.
5. Submit → the browser POSTs the structured observation to `/api/palm-reading/standard-report` and renders the
   deterministic report. The UI rejects any response whose `usedLLM !== false`.

## 6. Test English + Hindi
Each rule ships `interpretation` (EN) and `interpretationHi` (HI). Switch the app language toggle; the report
text is static per rule (no runtime translation, no LLM).

## 7. Stop + disable dev access
- Stop the dev servers (Ctrl-C in both terminals).
- `cd backend && npm run test:db:down` to remove the disposable Postgres container.
- Dev access is off the moment `PALMISTRY_LOCAL_PREVIEW` is unset or `NODE_ENV` is not `development`. Production
  never sets `PALMISTRY_LOCAL_PREVIEW`, so no further action is needed to keep Palmistry non-public.

## Optional — browser E2E (landing + report-render contract)
With the Vite dev server running:
```
cd frontend
E2E_BASE_URL=http://localhost:8081 \
E2E_CHROMIUM="$HOME/AppData/Local/ms-playwright/chromium-1254/chrome-win64/chrome.exe" \
npx playwright test e2e/palmistry.spec.ts --project=desktop
```
The full CV click-through (MediaPipe on a real palm photo → trace → live endpoint) additionally needs a
**consented real palm image**; it is intentionally not part of this read-only spec.
