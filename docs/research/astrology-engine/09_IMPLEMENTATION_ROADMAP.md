# 09 — Implementation Roadmap (ASTRO-CP series) — Palmistry-priority order

**Supersedes the earlier CP0..CP11 order** per `docs/research/PALMISTRY_PRIORITY_IMPLEMENTATION.md`
(business priority: Hasta Rekha / Palmistry must ship as early as possible, by **ASTRO-CP6**).

**Approval state (user, 2026-12-02):** CP0 accepted. **CP1 → CP2 → CP3 pre-approved to run sequentially**
without per-task approval. **STOP after CP3** to present Palmistry feasibility + architecture; Palmistry
production CV (CP4+) needs explicit architecture approval first. Boundaries (§11 of the directive) apply:
no Neon data; no Razorpay/wallet-logic/auth/consultation changes; no migration repair; no paid deps/datasets
without approval; no deploy/push without approval; no activating an unvalidated Palmistry feature.

Each checkpoint: **Goal · Depends on · Acceptance · Automated tests · Compatibility · Rollback.**
🔬 = astrologer sign-off · ⚖️ = legal/licensing · 👁️ = palmistry-expert sign-off.

> **Approved architectural decisions (unchanged):** retain astronomy-engine (no Swiss Eph prod dep); retain
> current Lahiri anchor, geocentric, mean node, whole-sign; retain traditional conventions pending validation;
> AI never invents facts (only interpretation/translation/chat); preserve visual theme + app architecture; no
> unnecessary rewrites. **A Python CV microservice is NOT pre-approved** — it may be *recommended* for Palmistry
> only if CP3 feasibility shows it is the most suitable option, after comparing alternatives.

---

## ASTRO-CP0 — Research & competitor validation ✅ COMPLETE (committed, PR #46)
Deliverables 00–10 + 15-feature matrix + `benchmarks/` + production-bound harness + Drik Panchang match +
AI-integrity trace + deterministic-interpretation spec. See `00_EXECUTIVE_SUMMARY.md`.

## ASTRO-CP1 — Production-code benchmark & CI regression harness  ✅ COMPLETE (commit 7edab2f)
- **Goal:** harden `benchmarks/prod/` (runs REAL production TS via `tsx`) into a CI regression gate; add the
  Swiss-Eph reference comparison (Moon/node/ascendant/ayanamsa) with tolerance-fail; keep Swiss Eph isolated.
- **Depends on:** CP0.
- **Acceptance:** (a) executes production calc functions; (b) detects missing/unexpected/**duplicate** profiles;
  (c) fails on calc error OR skipped profile OR missing golden; (d) golden update only via explicit flag;
  (e) CI independent of Neon/credentials; (f) Swiss Eph never a production dep; (g) *enabled* reference
  comparison fails on tolerance breach and is clearly distinguished from the golden snapshot; (h) boundary
  assertions (sign/nakshatra/pada edges, tithi range, tz offsets); (i) existing financial/security/backend CI
  preserved; (j) reproducible; (k) results + remaining limitations documented. Deferred reference comparisons
  explicitly listed & scheduled before the relevant feature is modified — never silently "passed."
- **Automated tests:** the harness is the test; add a CI workflow invoking the golden gate (no external deps);
  reference job runs only when explicitly enabled (Swiss Eph present).
- **Compatibility:** research/CI dir + a new workflow file only; **no production source change.**
- **Rollback:** disable/remove the workflow; harness is self-contained.
- **Scope guard:** do NOT expand into advanced-astrology benchmarking that would delay Palmistry.

## ASTRO-CP2 — AI integrity fixes & reusable structured-output validation
- **Goal:** fix the two integrity issues and build the *minimal* shared validation infra Palmistry needs.
- **Depends on:** CP0 (trace in `06` CP0-E). Independent of CP7 BirthProfile.
- **Issue A — AI compatibility %:** verify all refs to the unused AI compatibility endpoint; remove the endpoint
  + dead frontend code if confirmed safe; preserve deterministic Ashtakoota (`/api/compatibility`); verify no
  active feature depends on it.
- **Issue B — 402→mock interpretation:** remove the mock fallback; return a controlled error (or clearly
  labelled deterministic fallback); never present mock as genuine; ensure failed executions **release wallet
  reservations**; ensure no charge for failed/fabricated analysis; preserve the authoritative billing service.
- **Reusable Palmistry foundations (only what Palmistry needs):** structured analysis-result schema; runtime
  response validation; confidence/uncertainty representation; explicit failure states; analysis version
  metadata; AI-interpretation boundaries + guard against AI changing authoritative fields; safe tool-execution
  failure handling. **Reuse** existing patterns (`plainAstrology`, `panchang.birth.ts` guards, tarot
  `sanitizeReading`, `toolBilling.service`). No oversized generic framework.
- **Acceptance:** no endpoint returns AI-invented scores or mock-as-real; 402/error path releases reservation
  and charges nothing; deterministic Ashtakoota + Kundali unaffected; reusable validation module exists with
  tests and is documented for Palmistry reuse.
- **Automated tests:** unit tests — removed route 404s; mock branch gone; 402 releases reservation; validation
  accepts valid / rejects malformed; AI-boundary guard rejects field overwrite.
- **Compatibility:** **no change** to core wallet/payment/auth/consultation; billing prices untouched
  (interp tool prices already inactive); only dead/again-guarded AI paths change.
- **Rollback:** per-change feature flag / revert commit.

## ASTRO-CP3 — Palmistry research, CV feasibility & architecture  🎯 immediate priority
- **Goal:** audit existing Hasta Rekha; REA competitor research; CV library/model + dataset/licensing research;
  palm-line detection algorithm research; compare 4 architectures (A browser-first, B Node backend, C Python CV
  service, D hybrid); build **isolated PoCs** and measure real detection honestly; recommend the fastest
  *reliable* approach. Produce `palmistry/01-08` docs. **STOP** and present for architecture approval.
- **Depends on:** CP1/CP2 running; **independent of BirthProfile/Panchang/Kundali** (Palmistry must not be
  coupled to unrelated astrology). May proceed in parallel with CP1 CI runs.
- **Acceptance:** honest feasibility verdict — what detection actually works, failure cases, no fabricated
  accuracy; recommended architecture with cost/hosting/privacy/licensing; explicit staged-release proposal if
  full palm-line detection is not yet reliable; CP4–CP6 plan. ⚖️ dataset/model licensing surfaced; 👁️ rule
  sources identified.
- **Automated tests:** PoC scripts reproducible on synthetic/licensed test images.
- **Compatibility:** research-dir + isolated sandbox only; **no production change, no feature activation.**
- **Rollback:** n/a (research).

---
## Palmistry — re-sequenced per PALMISTRY_MASTER_REQUIREMENTS.md (knowledge-driven, line-first, 3 engines)
> CP3's single "CP4/5/6" is replaced by the master-requirements internal numbering below. CP1 (7edab2f),
> CP2 (98dc828), CP3 (7298c94) are COMPLETE.

## ASTRO-CP4A/4B/4C — Palmistry research & design ✅ COMPLETE (this checkpoint; research-only, stop for approval)
- **CP4A** CV + tracing experiments → `palmistry/11_...` + `poc/cv/` (enhanced classical: synthetic 51.7%→100% precision) + `poc/tracing/` (user-assisted PoC, tests pass). Pretrained ONNX `palm-line-reader` (MIT) + PLSU (academic) found.
- **CP4B** literature catalogue + source-grounded rules → `palmistry/09_...` (Cheiro 1916, Benham 1900 public-domain; Samudrika).
- **CP4C** deterministic rule-engine PoC → `poc/rule-engine/` (15 source-grounded rules, 6/6 tests, distinct reports per profile) + spec `palmistry/10_...`.
- **Gate:** architecture approval (3-engine, browser-first ONNX+tracing) before CP5A production code.

## ASTRO-CP5A — Production palm observation engine (Engine A)
Real line detection (ONNX `palm-line-reader` via ONNX RT Web, landmark-anchored) OR user-confirmed tracing;
Heart/Head/Life (+Fate where validated); per-line status/provenance/confidence; palm-facing + multi-hand gating
(§22 #1/#2); fix dominance≠handedness (§22 #4); mounts marked as geometric proxies (§22 #6); accurate overlays
from real coordinates only; versioned authoritative `PalmObservation`. ⚖️ weight/data licence + real-image
benchmark gate; 👁️. Feature OFF.

## ASTRO-CP5B — Production deterministic knowledge engine (Engine B, NO LLM)
Harden the CP4C rule engine; expand the versioned source-grounded catalogue (Cheiro/Benham verbatim + Samudrika);
individual + combination + exception + conflict + school rules; standard report generation; localization;
source traceability. 👁️ expert review before any rule is "reviewed". No DB schema change; no RAG.

## ASTRO-CP5C — Premium AI interpretation (Engine C)
Existing AI provider; grounded premium analysis over Engine A+B output; strict structured input/output; reuse
`analysisResult.ts` guards; server-side premium authorization; existing wallet settlement after output
validation; standard report survives AI failure; no mock-as-genuine. Per §16/§19/§20.

## ASTRO-CP6 — Complete Hasta Rekha product
Frontend (preserve theme) camera/upload/preview/overlay/standard+premium reports/uncertainty/i18n; backend
auth/validation/rule-exec/premium-auth/wallet; privacy (browser-local, consent, EXIF strip, retention, no
training w/o consent, no biometric ID); billing (no charge for rejected/failed/mock/sub-minimum; exactly-once;
reservation release); regression tests; release-readiness gate; flag until validated; honest staged release
(user-assisted tracing) if auto-detection not yet validated. Minimum acceptance per §24.

## ASTRO-CP6A — Advanced Palmistry (backlog, feasibility-scheduled)
Improved auto-detection; Sun/Mercury/marriage/travel/wrist lines; islands/chains/forks; special signs; mounts;
both-hand comparison. Do not delay the astrology roadmap for unsupported advanced features.

---
## Remaining astrology checkpoints (resume after Palmistry release-ready)
## ASTRO-CP7 — Shared BirthProfile calculation service
## ASTRO-CP8 — Calculation standards, versioning & metadata (defaults unchanged; 🔬 for changes)
## ASTRO-CP9 — Compatibility, Manglik & gemstone improvements (🔬)
## ASTRO-CP10 — Advanced Kundali: Vargas, Shadbala, Ashtakavarga, Yogas, Doshas (🔬)
## ASTRO-CP11 — Verified knowledge DBs & deterministic interpretation engine (remaining features) (⚖️)
## ASTRO-CP12 — Personalised daily horoscope & Bhavishya Marg
## ASTRO-CP13 — Divya Margdarshak & spiritual RAG
## ASTRO-CP14 — Complete platform regression & production readiness

Reuse Palmistry's validation/versioning/localization/rule-engine infra where appropriate; do NOT force
astrology features to depend on computer vision.

## Dependency graph
`CP0 ✅ → CP1 → CP2 → CP3 (⏹ approval gate) → CP4 → CP5 → CP6 → CP7 → CP8 → {CP9, CP10} ; CP11 → {CP12, CP13} ; CP14 last`
CP3 may overlap CP1/CP2 (independent). Palmistry (CP3–CP6) is deliberately decoupled from CP7+ astrology work.

## Cross-cutting rules
- Every production CP behind a feature flag; CP1 golden + reference gate guards calc changes.
- **No schema change** without documented approval (disposable local Postgres for DB-backed tests; never Neon).
- Payment/wallet/auth/consultation/Razorpay/migrations — untouched. No deploy/push without approval.
