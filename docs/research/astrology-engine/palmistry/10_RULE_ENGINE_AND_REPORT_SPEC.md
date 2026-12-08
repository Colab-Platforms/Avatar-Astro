# 10 — Deterministic Rule Engine + Report Specs (ASTRO-CP4C)

Specifies Engine B (deterministic knowledge) and the Standard/Premium report contracts. The **working PoC**
is `poc/rule-engine/` (ruleEngine.mts + run.mts + ruleEngine.test.mts, all passing) plus the tracing bridge
`poc/tracing/`. This doc is the spec; the PoC is the proof.

## Observation schema (Engine A → Engine B contract)
`PalmObservation { handedness; handType?; schools?; lines: { heart|head|life|fate: LineObservation } }`
`LineObservation { status: DETECTED|LOW_CONFIDENCE|NOT_VISIBLE|NOT_SUPPORTED; provenance; confidence[0..1];
length?; shape?; originWithLife?; curveIntoPalm?; terminationMount? }`
`Provenance = AUTOMATICALLY_DETECTED | USER_CONFIRMED | USER_TRACED | EXPERT_CONFIRMED | LOW_CONFIDENCE |
NOT_VISIBLE | NOT_SUPPORTED` (directive §11). Backend MUST treat this as **client-provided** and re-validate
schema/bounds/provenance/consistency (§20); schema validity does NOT prove the data came from a real photo.

## Rule schema (directive §8.1) — implemented in the PoC
`Rule { id; version; featureCategory; interpretationCategory; school; sourceId; chapter; provenance
(source-grounded|traditional-consensus|illustrative-fixture); requires: Condition[]; minProvenanceLevel?;
interpretation; localeKey; exceptions?; conflictsWith?; priority; expertReviewStatus; limitations? }`
- **Source-derived conditions vs engineering thresholds are separated** (§8.1): discrete traditional
  conditions live in rules; numeric measurement thresholds live in Engine A / the tracing measurer
  (`poc/tracing` constants are labelled "engineering, not attributed to any book").
- Every rule cites `sourceId`+`chapter`; `expertReviewStatus: unreviewed` until a palmist signs off.

## Rule execution (implemented + tested)
1. **School filter** — only rules whose `school` ∈ requested schools match (default western-classical). Schools
   are **never silently merged**; same feature in two schools → two separate, tagged items. (tested)
2. **Match** — a rule fires only if every `Condition` holds AND the referenced line is actually observed
   (status DETECTED/LOW_CONFIDENCE) with the property measured. **Missing/unmeasured ⇒ no interpretation**
   (no fabrication; tested). `NOT_VISIBLE`/`NOT_SUPPORTED` never fire.
3. **Conflict resolution** — `conflictsWith` sets: keep highest `priority`, **record the suppressed match**
   (`conflictsNoted`), never blend contradictory readings. (tested)
4. **Dedupe** — identical interpretation text within a category emitted once.
5. **Grouping/ordering** — by `interpretationCategory`, priority-sorted.
6. **Traceability** — every emitted item carries source title + chapter + provenance + review status. (tested)
7. **Versioning** — rule `version` + engine version in output metadata.

## PoC evidence (reproducible)
`cd backend && npx tsx ../docs/research/astrology-engine/palmistry/poc/rule-engine/run.mts` → 3 synthetic
profiles produce **clearly different** source-cited reports (Earth/cautious vs Water/imaginative vs sparse);
`npx tsx --test .../ruleEngine.test.mts` → **6/6 pass** (different-reports, no-fabrication, conflict-recorded,
school-filtering, traceability, catalogue-integrity). Rule catalogue: 15 rules (8 source-grounded from Cheiro
Ch II/III, 5 traditional-consensus, 1 illustrative-fixture, 1 Indian-school) — all unreviewed.

## Standard report spec (directive §15) — NO LLM
Generated entirely by Engine B. Sections (only when supported by an actual observation):
overview · detected/user-confirmed line overlays (from Engine A, authoritative) · per-line characteristics +
traditional meaning (rule-cited) · combined interpretations · hand-shape · geometry · fingers · mounts/signs
(only if reliably supported) · personality/career/relationship (traditional, rule-cited) · strengths/reflective
guidance · **source references** · unclear/unsupported features · limitations. Every personalized line is
traceable to (observed characteristic → documented rule). Two same-hand-type users with different lines get
different reports (PoC demonstrates). No medical/lifespan/guaranteed-outcome claims; Life Line ≠ lifespan.

## Premium report spec (directive §16) — AI over verified facts only (Engine C)
AI input = authoritative observations + provenance + matched deterministic rules + source metadata +
limitations + unsupported features + requested language. AI may deepen/synthesize/translate; it **must not**
invent lines/measurements/rules/citations, change confidence, interpret unsupported features as detected, or
modify standard results. Reuse `backend/src/utils/analysisResult.ts` guards (`assertAuthoritativePreserved`
on observation fields; `textMentionsForbidden` seeded with NOT_VISIBLE/NOT_SUPPORTED line names to reject
invented lines). On AI failure: standard report persists; existing reservation-release/controlled-failure
(CP2 pattern) applies; never present mock as genuine. Structured input/output contracts; server-side premium
authorization + existing wallet settlement only after output validation (§19/§20).

## Knowledge storage (directive §18)
Start with **versioned TypeScript rule modules / JSON** in-repo (the PoC uses a typed TS module). **No DB
schema change** for a small static catalogue. Preserve source metadata + rule version + review status. Move to
PostgreSQL only with demonstrated need + approval. **No RAG / vector DB / pgvector** (directive §17) — the
rule engine already selects the relevant knowledge; pass matched rules directly to premium AI.
