---
name: run-palm-reading
description: Run, launch, drive, or screenshot the Palm Reading (palmistry) workflow in a real browser. Use when you need to see the palm-reading feature working end-to-end — upload → MediaPipe detection → the "detected" line-review screen → the generated standard report — without standing up the backend, Postgres, or auth. Covers the auto-detection + one-click-accept interpretation flow.
---

# Run the Palm Reading workflow

The Palm Reading feature (`src/pages/PalmReading.tsx`) is a browser-only React flow:
upload a palm photo → **real in-browser MediaPipe** quality + landmark detection →
facing confirmation → automatic principal-line detection → a "detected" review screen →
Generate → a deterministic standard report rendered from the backend.

Drive it with the committed driver **`.claude/skills/run-palm-reading/driver.mjs`**. It
spawns the real Vite dev server, drives Chromium with Playwright, and **intercepts the
backend** (API origin `localhost:5000`) so no Docker/Postgres/auth is needed. MediaPipe
and the client-side auto-detector still run for real; only the HTTP report response is
mocked (and it echoes the real observation the UI posts).

**All paths below are relative to `frontend/`** (the unit). Environment here is Windows
with Git Bash / PowerShell; commands were verified in Git Bash.

## Prerequisites

- Node + the repo's installed deps (`@playwright/test` is already a dev dependency).
- Playwright's Chromium, matched to the installed Playwright version — install once:
  ```bash
  npx playwright install chromium
  ```
- The git-ignored test photos in `../docs/research/astrology-engine/palmistry/test-images/`
  (`right-hand.jpg`, `left-hand.jpg`, `back-side.jpg`). The driver fails fast with a clear
  message if they're absent.

No backend, database, or env file is required — the driver mocks the API.

## Run (agent path)

From `frontend/`:

```bash
node .claude/skills/run-palm-reading/driver.mjs
```

What it does and prints, in order: `vite up on <port>` → `workflow rendered` →
`checking photo (real MediaPipe)` → `reached review` → `reached DETECTED screen` (prints the
detected-line list) → `REPORT rendered` (prints the exact promoted observation the UI
POSTed) → `DONE`.

Screenshots land in `.claude/skills/run-palm-reading/shots/` (git-ignored — they embed the
private photos):
- `B-detected.png` — the "detected" review screen (lists only detected/uncertain lines).
- `C-report.png` — the rendered standard report.
- `A-retake.png` — only if the photo is rejected at the quality gate.

**Look at the screenshots.** `B-detected.png` should list only the lines actually found
(e.g. Heart "Confirmed trace", Life/Fate "Uncertain"); a line MediaPipe/auto-detection
didn't find is omitted. `C-report.png` should show "Major palm lines" (detected/uncertain
only, with derived characteristics on confirmed lines) and a non-empty "Traditional
interpretations" section.

Options (env vars):
- `IMAGE=left-hand.jpg` — use a different test photo (default `right-hand.jpg`).
- `SHOTS_DIR=/abs/dir` — write screenshots elsewhere.

## Run (human path)

```bash
VITE_PALMISTRY_LOCAL_PREVIEW=1 npm run dev
```
Then open `http://localhost:5173/palm-reading`. You still need a real signed-in session
and a running backend for the report step, so this path is only useful for eyeballing the
landing/upload UI — the driver is the way to exercise the full flow.

## Gotchas (hard-won — these are why the driver exists)

- **The feature is gated.** It renders only when `import.meta.env.VITE_PALMISTRY_LOCAL_PREVIEW=1`
  (dev build) **and** the API base host is loopback. The default API base is
  `http://localhost:5000/api` (loopback), so the driver sets only the one flag.
- **The injected session gets wiped without a backend.** A startup auth call hits the
  absent backend, gets 401, and clears the persisted session (`isAuthenticated` flips to
  false → Generate opens the sign-in gate instead of posting). The driver intercepts
  **all** `http://localhost:5000/**` calls with success envelopes so the session survives.
  The auth store is zustand-persisted under localStorage key `auth`, shape
  `{ state: { user, accessToken, refreshToken, isAuthenticated }, version: 0 }`.
- **The photo must be padded.** The quality gate rejects a hand touching the frame edge
  ("cropped hand"). The driver draws the photo onto a larger canvas with ~22% margin
  before feeding it to the real file-input onChange path.
- **Handedness must be confirmed by trial.** The app rejects a declared hand/mirror that
  disagrees with MediaPipe's handedness estimate. The estimate isn't exposed, so the
  driver tries `(Right,off) (Right,on) (Left,off) (Left,on)` until one reaches the detected
  screen. A mismatch shows a review error instantly; a valid combo runs async detection.
- **Auto-detection is honest-but-partial.** The detector reliably finds the transverse
  Heart/Head lines; Life/Fate are capped at "Uncertain". Clicking **Generate** is treated
  as the user confirming the detected lines: the frontend promotes each DETECTED line to
  `USER_CONFIRMED` (deriving length/shape/direction from its path) so the rule engine can
  interpret it. Uncertain lines are left as-is. The driver logs the exact promoted
  observation it posts, so you can verify this.
- **The review form's three `<select>`s are positional:** index 0 = facing, 1 = hand in
  photo, 2 = dominance. CSS `:has()` selectors on them were flaky under Playwright; use
  `.nth()`.
- **Windows cleanup:** the driver kills the Vite tree with `taskkill` on win32.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `Executable doesn't exist at ...chromium_headless_shell-<N>` | `npx playwright install chromium` — the installed browser build didn't match the Playwright version. |
| `MISSING test image: .../right-hand.jpg` | The photos are git-ignored; obtain them and place them in `docs/research/astrology-engine/palmistry/test-images/`. |
| `photo rejected at quality gate: <msg>` | The photo didn't pass MediaPipe/quality (blurry, cropped, no clear hand). See `A-retake.png`; try `IMAGE=left-hand.jpg`. |
| `could not reach detected screen (no combo matched ...)` | MediaPipe didn't produce a confident handedness, or no line cleared detection on this photo. Try a different `IMAGE`. |
| Report step shows the sign-in gate | The API interception didn't catch the auth call — confirm nothing changed the API base off `localhost:5000`. |
