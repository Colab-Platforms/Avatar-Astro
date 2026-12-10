# 14 — ASTRO-CP6A Completion: Frontend Integration, Verification, Dev Access

Status of the CP6A completion directive. **All changes uncommitted for review.** Public Palmistry stays
disabled; nothing deployed/pushed. Legend: **[Done]** / **[Done+Verified]** (ran it) / **[Blocked]** (exact
reason) / **[In progress]** (background agent).

## Workstream A — frontend integration · [Done+Verified]
`frontend/src/pages/PalmReading.tsx` is the single Palmistry page (no duplicate), rewired to the new pipeline:
landing → camera/upload → preview → processing (MediaPipe `checkQuality` + `preprocess`) → review →
**guided tracing** (`PalmTraceEditor`) → report. It builds a versioned `PalmObservation` (schemaVersion,
`handedness`, explicit `handDominance` — only if the user selects it, NEVER inferred from handedness,
`geometry`, tracing-derived `lines`, `mountsSupported:false`), client-validates via `validateObservation`,
POSTs `{observation}` to `/api/palm-reading/standard-report`, and **rejects any response unless
`data.usedLLM === false`** (explicit zero-LLM guard). Components: `PalmPhoto`, `PalmTraceEditor` (trace /
undo / reset / confirm / skip-not-visible), `PalmStandardReport`, `PalmEducation` (separately-labelled
illustrative diagram). Error states handle 400/404/503/429.

## Template-path removal · [Done+Verified — code evidence]
`grep` confirms `PalmReading.tsx`, `PalmTraceEditor.tsx`, `PalmStandardReport.tsx` never call
`defaultPalmAnalysisEngine.analyze()`, `estimatePalmFeatures`, or `lineEstimator`/`buildLines`. Overlays +
report consume **only** `observation.lines[id].path` (the user-traced polylines). `defaultPalmAnalysisEngine`
is used solely for genuine `checkQuality` (MediaPipe landmarks, blur/size gating) and `preprocess`
(crop/align/enhance). `lineEstimator` template lines are therefore NOT consumed as observations.
Browser-level screenshot evidence is gated on the dev-server run (below) — the code path is proven; the live
screenshot requires starting the dev servers + MediaPipe.

## Release gate (CP6A §5) — FAIL-CLOSED [Done+Verified]
**Correction to the earlier draft of this doc:** the standard-report route does NOT rely on the admin feature
switch (which fails OPEN — a missing `feature.palm-reading.enabled` key defaults to enabled, and
`featureGate` swallows DB errors). Relying on it alone would leave Palmistry publicly enabled by default.
Instead the route's FIRST middleware is a Palmistry-specific **fail-closed** gate, `palmPreviewAllowed(env,
remoteAddress)` in `backend/src/routes/palmReadingRoutes.ts`: access is granted ONLY when **all three** hold —
`NODE_ENV === "development"` **and** `PALMISTRY_LOCAL_PREVIEW === "1"` **and** the caller is loopback; anything
else returns **404**. Production (`NODE_ENV !== "development"`) is therefore always closed regardless of the DB
feature flag; a missing or unreadable config can never silently enable public Palmistry. `auth("USER")` still
applies after the gate. Tests: `releaseGate.node-test.ts` (the enabled/disabled/missing/failed config matrix, 4
cases) + the DB-backed `standardReportApi.node-test.ts` (admin-disable still yields 503 when the gate is open).

**§8 full-scope gate audit:** BOTH palmistry endpoints are now behind `localPreviewOnly` — `/standard-report`
AND the legacy `/check` stub (previously `/check` had only the fail-open `feature()` gate; it is unused by the
workflow and now fail-closed too). The frontend `/palm-reading` route renders a **disabled fallback** in
production (`localPreviewEnabled()` requires `import.meta.env.DEV` + `VITE_PALMISTRY_LOCAL_PREVIEW=1` + loopback,
all false in a prod build). **Body-limit:** the app mounts a global `express.json({limit:"200kb"})` before the
routers, and `express.json` skips an already-parsed body — so the route-level `express.json({limit:"120kb"})`
was a no-op. A `limitObservationBody` Content-Length guard now enforces the 120 kb cap independently (413
`PAYLOAD_TOO_LARGE`), tested. No unrelated feature flags were changed.

The standard-report route is mounted via `backend/src/routes/registerApiRoutes.ts` → `palmReadingRoutes.ts`
(`POST /api/palm-reading/standard-report`). Full Windows dev-preview steps are in `CP6A_LOCAL_PREVIEW.md`.
```
# Backend (NON-production DATABASE_URL only; NEVER prod Neon) — the gate requires BOTH env vars:
cd backend  &&  NODE_ENV=development  PALMISTRY_LOCAL_PREVIEW=1  npm run dev     # Express :5000, API /api
cd frontend &&  npm run dev                                                      # Vite  :8081
# Open http://localhost:8081/palm-reading → sign in (auth("USER")) → run the workflow.
# Standard report is free + deterministic (no coins, no LLM).  Omit PALMISTRY_LOCAL_PREVIEW → route 404s.
```
Keeping it non-public: do NOT deploy this branch; production never sets `PALMISTRY_LOCAL_PREVIEW`, so the route
is closed there by construction. Do not hardcode a bypass; do not change production feature config. To "turn
off" dev access, stop the dev servers (or just unset `PALMISTRY_LOCAL_PREVIEW`).

## Workstream C — automatic detection · [Blocked, documented] (Agent D)
See `13_DETECTION_INVESTIGATION.md`. No commercially-clear palm-line model exists (YOLO11-based = AGPL;
Roboflow/others = scraped-image provenance defect; `palm-line-reader` = MIT code but non-consented training
data → BLOCKED). The replaceable `detector.ts` interface is preserved; **user-assisted tracing is the working
line-analysis path now**. Real-image collection/annotation protocol for the team is in `13_...`.

## Verification results (actually executed this checkpoint)
| Check | Result |
|-------|--------|
| Backend `tsc --noEmit` | **PASS** (0 errors) |
| Backend build `npm run build` (tsc && tsc-alias) | **PASS** (exit 0) |
| Frontend `tsc --noEmit -p tsconfig.app.json` | **PASS** (0 errors) |
| **Frontend Vite production build** `npm run build` | **PASS** (exit 0, built ~43s) |
| Palmistry observation/measure/engine/report/tracing unit tests | **PASS 16/16** |
| Palmistry release-gate (§5) `releaseGate.node-test.ts` | **PASS 4/4** (fail-closed config matrix) |
| Rule catalogue `validateCatalogue()` | **PASS ([] — clean)** after integration (77 rules) |
| CP1 astrology golden gate | **PASS** (346/346 invariants; golden OK — no regression) |
| CP2 AI-integrity tests | **PASS 5/5** |
| Backend `npm run build` (tsc && tsc-alias) | **PASS** (exit 0) |
| Frontend `tsc` + Vite production build | **PASS** (built ~34s) |
| **DB-backed backend suite** (auth/wallet/security/chat/payments/db-guards) | **PASS 201/201** (Docker up 29.9.3; disposable local PG 127.0.0.1:54329; `assertSafeTestDatabase` refuses Neon/Render/prod) |
| **Palmistry standard-report API** (DB-backed, real server + JWT) `standardReportApi.node-test.ts` | **PASS 5/5** — route mounted; anon→401; malformed→400; valid→200 `usedLLM:false` + source-grounded, every item `sourceVerified`; **413 on >120kb body (§8 guard)**; admin-disable→503 |
| **Browser E2E — LIVE full workflow on real palm photos** `palmistry.spec.ts` | **PASS 3/3** in real Chromium vs REAL local backend + Postgres: upload → **real MediaPipe detection** → quality/preprocess → review → **user tracing** → authenticated `/standard-report` → rendered report (EN **and** Hindi) + §5 different-observation report + mobile. 18 screenshots in `e2e/reports/live/` (git-ignored — they embed the private photos). |
| ↳ report contract (REAL detection + MOCKED endpoint) | usedLLM:true → rejected; missing usedLLM → rejected; 400/500 → recoverable UI; usedLLM:false → renders |
| ↳ real-image handling (right/left/back/blur/multi/invalid/rotate/mirror) | palm→review; back→detected-but-rejected via user facing-confirmation (CV can't tell palm-vs-back); blur→retake; multi→"more than one hand"; invalid→retake; rotate/mirror→detected. `real-image-results.json` captured. |

**To run the DB suite + full E2E:** start Docker Desktop, then `cd backend && npm run test:db:up && npm run
test:db:init && npm run test:db:run`; and for E2E, start the dev servers (above) and
`cd frontend && E2E_BASE_URL=http://localhost:8081 npx playwright test e2e/palmistry.spec.ts`.

## Knowledge catalogue (programmatic) — POST-integration (`catalogueStats()`, not estimated)
`palm-rules@3.0.0` · **total 78** (was 74). byStage: production 13, inactive-unsupported 64, illustrative 1.
bySource: cheiro-pfa-1916 67, cheiro-loth-1897 3, heron-allen-practical-1887 1, benham-1900 4,
samudrika-das-mishra 2, heron-allen-1885 1. sourceVerified 77; commercialRightsUS 75; **expertReviewed 0**;
observationSupported 14; **internalEligible 13; publicEligible 0** (expert review pending — honest);
**withSupportingSources 14**; withModifiers 4; withExceptions 2. Full item-by-item reconciliation of all 176
extracted interpretations is in `15_KNOWLEDGE_RECONCILIATION.md`; the inactive-rule capability-gap plan is in
`16_OBSERVATION_CAPABILITY_GAPS.md`.

**§1–§3 integration (done inline this session, verified):** The existing catalogue already carried the
observable head/heart/life/fate rules, predominantly from Cheiro *Palmistry for All*. Agent B's local-book
extraction (Cheiro *Language of the Hand* = `cheiro-loth-1897`; Heron-Allen *Practical Cheirosophy* =
`heron-allen-practical-1887`, see §2) **corroborates** those rules, so — per "deduplicate while retaining all
source references; do not blindly append ~120" — the local books were attached as `additionalReferences`
(cross-source verification) across the observable **head, heart, life and fate** rules (13 refs total), not just
head. **4 genuinely-new rules** were added: `fate.origin.wrist` (a NEW observable **production** rule — wrist
origin is in the trace contract yet the catalogue only had it future-gated), plus 3 inactive-unsupported
(`loth.head.continuity.chained`, `heron.head.fork.moon`, `loth.head.branch.to-mount`). Per §3 a single traced
polyline cannot establish a chain/fork/branch, so those 3 stay inactive and can never enter a report (proven:
`loadInternalRules()` excludes them; the DB-backed API test asserts every rendered item is source-verified).
Non-traceable families (sun/mercury/secondary/signs/mounts/Samudrika) remain inactive-unsupported — the trace
contract did not gain new expressiveness; see `15_`/`16_` for the full reconciliation + unlock plan.

**§2 source-metadata fix [Done]:** added `heron-allen-practical-1887` (Practical Cheirosophy, 1887) as a source
DISTINCT from the genuine `heron-allen-1885` (Manual of Cheirosophy, 1885); `cheiro-loth-1897` and
`cheiro-pfa-1916` remain distinct editions with their own chapter/page refs. No verified rule mis-cited the
1885 work (only the sourceVerified:false fixture referenced it), so no page-ref migration was required.

## Remaining blockers / requirements for your team
1. ✅ Docker up (29.9.3) — DB suite (201/201) + Palmistry API (5/5) + LIVE browser workflow (3/3) all ran.
2. ✅ Consented real palm photos supplied (`test-images/`, git-ignored) and used for the full MediaPipe workflow.
3. 👁️ **Palmistry-practitioner review** before any rule becomes publicEligible (currently 0 — by design).
4. ⚖️ Automatic detection stays BLOCKED: no commercially-clear model among investigated candidates (`13_...`);
   ship user-assisted tracing, or commission a **consented in-house dataset** (protocol in `13_...`).
5. 🖐️ **Only 3 single-hand photos** were provided → "multiple hands" was tested via an in-browser 2-hand
   composite (real MediaPipe still ran); blur/dark/rotate/mirror are derived from the real photos in-browser.
   A larger consented set would strengthen the real-image benchmark (this is feasibility testing, not
   production-CV validation — stated honestly).

## Not done / deferred (honest)
- CP5C premium AI — not started (deferred per directive).
- `IP` catalogue items (short head line, long heart line) are observable but left un-ruled pending practitioner
  thresholds; corroboration refs for the non-traceable sun/mount/sign families are deferred (they can never be
  active under the current contract). See `15_`/`16_`.
- MediaPipe cannot reliably distinguish palm-vs-back from landmarks alone — handled by **user facing-confirmation**
  (back-of-hand reaches review then is rejected on confirmation), not claimed as CV accuracy.
