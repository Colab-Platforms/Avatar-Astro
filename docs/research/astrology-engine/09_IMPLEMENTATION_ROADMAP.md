# 09 — Implementation Roadmap (ASTRO-CP series)

Approved checkpoint naming/order (user decision 2026-12-02). **Proposal only — no implementation begins
until explicit approval of each checkpoint.** Boundaries (§17): no production-code/schema/payment/wallet/
auth/consultation changes without sign-off; no Neon data; no commit/push/deploy; no purchases; no prod deps.

Each checkpoint: **Goal · Depends on · Acceptance criteria · Automated tests · Compatibility · Rollback.**
🔬 = needs qualified-astrologer sign-off · ⚖️ = needs legal/licensing review.

> **Dependency adjustments from the earlier draft (documented):** benchmark/CI (now **CP1**) is sequenced
> **before** everything else as the safety net; AI-integrity fixes (now **CP2**) are **before** the
> BirthProfile refactor (now **CP3**) because they are small, high-value, and independent of it (they only
> remove/validate AI paths, touching no calculation). Standards/metadata (**CP4**) follows BirthProfile so
> metadata is emitted from one place. Everything else matches the prior CP4–CP9 content, renumbered.

---

## ASTRO-CP0 — Research completion & competitor validation ✅ (this checkpoint)
- **Goal:** finish audits, build a production-bound benchmark, validate vs Swiss Eph + a competitor, trace the
  AI issues, research deterministic interpretation, revise this roadmap.
- **Status:** **COMPLETE.** Deliverables 00–10 updated; `benchmarks/prod/` production harness
  (12/12 profiles, 249/249 invariants, golden snapshot); Swiss-Eph ≤0.6′; Drik Panchang 2024-01-15 near-exact;
  AI-issue trace (`06` CP0-E); deterministic-interpretation spec (`04` CP0-D). Open items carried forward below.
- **Acceptance:** all CP0 sub-tasks A–F documented with evidence + honest blockers. **Met.**
- **Gate to CP1:** user approval.

## ASTRO-CP1 — Production-code benchmark & CI regression harness
- **Goal:** productionise `benchmarks/prod/` as a CI gate; broaden profile set; wire the Swiss-Eph reference as
  a dev-only job; resolve the ascendant cross-check limitation.
- **Depends on:** CP0.
- **Acceptance:** `run-prod.mts` golden gate runs in CI and fails on any calc regression > epsilon or invariant
  break; profile set expanded (add more boundary/historical/international + South-hemisphere + high-lat);
  ascendant compared to a Swiss-Eph houses API within tolerance; Moshier-vs-datafile documented.
- **Automated tests:** the harness itself is the test; add it to CI (dev-only; Swiss Eph never shipped).
- **Compatibility:** zero production-code change (research/CI dir only); Swiss Eph isolated via `$SWISSEPH_WASM`.
- **Rollback:** CI-only; disable the job. No runtime impact.

## ASTRO-CP2 — AI integrity fixes & structured output validation
- **Goal:** (a) remove the OpenRouter **402→mock** chart-interpretation branch (`chatgptService.ts:108-129`),
  fail loudly like Tarot/Horoscope; (b) remove the dead AI **sun-sign "compatibility %"**
  (`generateCompatibilityAnalysis` + route + unused `useAICompatibility`); (c) apply structured field
  validation to chart interpretation; (d) delete confirmed dead code (`astroApiService`, `horoscopeController`,
  `chatgptService.generateDailyHoroscope`).
- **Depends on:** CP0 (trace done in `06` CP0-E). Independent of CP3.
- **Acceptance:** no endpoint returns AI-invented scores or mock text as real; 402/any provider error →
  `releaseToolExecution("FAILED")` (no charge, no stored mock); live Kundali AI reading shows a real error on
  provider failure; deterministic Ashtakoota (`/api/compatibility`) + Kundali (`/api/birthchart`) unaffected.
- **Automated tests:** unit tests — mock branch removed; 402 path releases reservation & returns error;
  removed route returns 404; validation rejects malformed AI output.
- **Compatibility:** wallet/tool-billing untouched (prices already inactive; reservation release path unchanged);
  no schema change; frontend only loses an unused hook + gains a proper error state on the Kundali reading.
- **Rollback:** per-route feature flag; revert commit.
- **Pre-req check (operator, read-only):** run the `tool_executions` query in `06` CP0-E to quantify any
  historical mock settlements before deploying.

## ASTRO-CP3 — Shared BirthProfile calculation service
- **Goal:** one cached `computeBirthProfile(date,time,place,options)` returning positions, ascendant, D1, D9,
  nakshatra/pada, dignity, retro/combust, Vimshottari, Panchang; every chart feature calls it (no recompute).
- **Depends on:** CP1 (golden gate must exist first).
- **Acceptance:** kundali/compat/gemstone/baby-name/vehicle produce **byte-identical** output to today
  (golden files) while sharing one path.
- **Automated tests:** existing module tests + golden snapshots unchanged; new BirthProfile unit tests.
- **Compatibility:** pure internal refactor behind a flag; no API/schema/billing change.
- **Rollback:** flag back to per-feature calls.

## ASTRO-CP4 — Calculation standards, versioning & metadata
- **Goal:** configurable ayanamsa anchor (ICRC-official default vs Swiss-Eph parity), node type (mean default +
  true option), frame (geocentric default + topo option), house system, dasha-year; emit a metadata block on
  every result (`{engine, version, ayanamsaModel/Deg, nodeType, houseSystem, frame, dashaYearDays, computedAtUtc}`).
  Defaults unchanged (per user decision) pending 🔬.
- **Depends on:** CP3.
- **Acceptance:** switching a setting changes output predictably; metadata matches settings; **defaults identical
  to today** unless an astrologer approves a change.
- **Automated tests:** snapshot per setting; default path matches golden.
- **Compatibility:** additive response field; UI "calculation details" can surface it; no schema change.
- **Rollback:** config default = current behaviour.

## ASTRO-CP5 — Compatibility, Manglik & gemstone improvements
- **Goal:** add Manglik/Mangal-dosha matching (+ cancellations) and optional Navamsa compatibility to the
  36-pt engine; version the gemstone ruleset + expose the school. 🔬
- **Depends on:** CP3, CP4.
- **Acceptance:** Manglik detection matches a documented ruleset on test charts; gemstone output cites ruleset version.
- **Automated tests:** reference charts with known Manglik status; gemstone rule unit tests.
- **Compatibility:** additive to existing compatibility/gemstone responses; existing fields unchanged.
- **Rollback:** feature flag.

## ASTRO-CP6 — Advanced Kundali: Vargas, Shadbala, Ashtakavarga, Yogas & Doshas
- **Goal:** D2,D3,D7,D10,D12,D16,D24,D30,D60 (classical varga sequence, test-backed); Shadbala; Ashtakavarga;
  Yoga/Dosha detection. 🔬 validate vs Jagannatha Hora / PyJHora reference values (AGPL → reference-only).
- **Depends on:** CP1 (golden), CP3.
- **Acceptance:** vargas/Shadbala/Ashtakavarga match reference within documented tolerance on test profiles;
  D9 confirmed against classical varga sign-sequence rules.
- **Automated tests:** per-varga unit tests vs reference; golden snapshots.
- **Compatibility:** additive chart data; existing D1/D9 output unchanged.
- **Rollback:** flag; additive only.

## ASTRO-CP7 — Verified knowledge DBs & deterministic interpretation engine
- **Goal:** build the rule+template interpretation engine (§04 CP0-D) producing complete reports **with zero
  AI**; fixed knowledge DBs — tarot (full 78 + reversed), scripture (public-domain Sanskrit + licensed
  translation, chapter/verse keyed), baby-name+meaning (licensed), gemstone catalog; AI optional phrasing with
  citation verification. ⚖️ dataset/translation licensing.
- **Depends on:** CP3 (facts), CP4 (metadata). Licensing decisions (§07).
- **Acceptance:** a complete basic report renders with AI disabled; every verse/card/name resolves to a DB row;
  AI layer cannot add/change facts (validator-enforced).
- **Automated tests:** render reports with AI off; citation-resolution tests; validator rejects fact drift.
- **Compatibility:** multilingual via existing i18n; additive; no schema change beyond additive knowledge tables ⚖️.
- **Rollback:** AI-phrasing flag; rule engine is the stable base.

## ASTRO-CP8 — Personalised daily horoscope & Bhavishya Marg
- **Goal:** deterministic transit + dasha event timeline (ingress/retro via longitude root-finding, reusing the
  Panchang crossing search); personalised daily horoscope over BirthProfile + transits; AI phrasing only.
- **Depends on:** CP3, CP7 (templates).
- **Acceptance:** computed transit/ingress dates match Swiss-Eph reference within tolerance; generic sun-sign
  horoscope remains available; AI text only describes computed events.
- **Automated tests:** transit-date tests vs reference; horoscope renders with AI off.
- **Compatibility:** additive personalised variant; existing cached generic horoscope unchanged.
- **Rollback:** flag.

## ASTRO-CP9 — Divya Margdarshak & spiritual RAG
- **Goal:** retrieval over the CP7 knowledge DB (pgvector or keyword) with strict citation verification; keep
  screening + daily limits; `contradictsFacts`/`citesScripture` become hard rejects.
- **Depends on:** CP7.
- **Acceptance:** every scriptural claim cites a real DB row; uncited scriptural claims rejected; screening/limits intact.
- **Automated tests:** citation-verification tests; injection/off-topic screening tests.
- **Compatibility:** builds on existing `innerVoiceRoutes`/AI-proxy; billing unchanged.
- **Rollback:** flag back to current grounded-chat behaviour.

## ASTRO-CP10 — Palmistry computer vision
- **Goal:** implement the chosen §04 7.4 scope — education-only / deterministic hand-metrics (MediaPipe
  landmarks → shape/proportion/mounts) / full trained principal-line model. Keep feature **dormant** until
  validated. 🔬 dataset/model licensing ⚖️.
- **Depends on:** scope + licensing decisions; independent of the calc track.
- **Acceptance:** honest separation of *measured* vs *interpreted*; no claim the CV did not produce; accuracy
  validated on a labelled test set before activation.
- **Automated tests:** CV unit tests on fixture images; measurement-vs-claim audit.
- **Compatibility:** net-new; feature stays off (`palm.reading` remains inactive) until sign-off.
- **Rollback:** feature flag (default off).

## ASTRO-CP11 — Full regression & production readiness
- **Goal:** end-to-end regression across all features; broaden benchmark profiles; load/perf check; metadata &
  audit review; staged rollout plan.
- **Depends on:** CP1–CP10 (as adopted).
- **Acceptance:** full golden + reference suite green; perf within budget; every result carries metadata; no AI
  on any factual path; wallet/auth/consultation untouched.
- **Automated tests:** full CI suite incl. the benchmark gate + feature tests.
- **Compatibility:** final verification that payment/wallet/auth/consultation/schema are unchanged.
- **Rollback:** staged feature flags; per-checkpoint revert.

## Dependency graph
`CP0 ✅ → CP1 → {CP2, CP3} ; CP3 → CP4 → {CP5, CP6} ; CP7 → {CP8, CP9} (CP7 needs CP3/CP4) ; CP10 independent ; CP11 last`

## Cross-cutting rules
- Every CP behind a **feature flag**; the CP1 golden + Swiss-Eph CI gate guards every calc change.
- Staging → compare golden → enable per feature. Rollback = disable flag / revert.
- **No schema change in CP1–CP4;** CP7 may add *additive, reversible* knowledge tables (approval required).
- **Payment, wallet, auth, consultation, Prisma migrations, Neon data — untouched throughout.**
