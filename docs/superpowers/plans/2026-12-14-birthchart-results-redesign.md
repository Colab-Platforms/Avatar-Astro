# Birth Chart Results Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reskin and reorder the Janam Kundali results page to the app's "Rose Gold Elegance" card system — charts first, "chart in short" last, a new always-visible graha→house breakdown — without changing any behaviour or data.

**Architecture:** Restyle-in-place. Every existing component keeps its logic and `data-testid`s; `KundaliResults` gets a new section order, `results.css.ts` becomes the shared visual system, `KundaliPanels` is split presentationally into three sections (Charts / At a glance / Technical details), and one new presentational component (`GrahaEffects`) renders the written graha→house list from data the server already returns.

**Tech Stack:** React + TypeScript, Tailwind + injected CSS (`results.css.ts`), react-i18next, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-14-birthchart-results-redesign-design.md`

## Global Constraints

- UI/order only. No functionality, data, interaction, or i18n copy is removed.
- Preserve every existing `data-testid` (notably `bc-results`, `kundali-panels`, `kundali-summary`, `kundali-guide`, `kundali-ai-reading`, `growth-guide`, `lagna`, `lp-working`, `zone-deeper`, `chart-d1`, `chart-d9`) so current tests keep passing.
- Visual tokens are fixed verbatim: card `#FFF8F3` / radius 16px / border `1px solid rgba(84,32,46,.22)` / shadow `0 2px 14px rgba(84,32,46,.06)`; page gradient `linear-gradient(135deg,#FFF4EC,#FCEAE1,#F5DCD0)`; section titles `font-home-serif` (Cinzel) semibold sentence-case `#54202e`; content max-width `1280px`.
- No boxes inside boxes: internal data uses hairline dividers, label/value grids, divided columns, tables.
- New section titles added as new i18n keys in `en.json` only, consumed with an English `defaultValue` fallback (matches the existing `kundali.results.zoneA.label` pattern) so other locales don't break.
- GrahaEffects reuses existing translated fragments (`birthChart.planetInfo.*.themes`, `birthChart.houses.*.name`, `birthChart.houses.*.areas`, `birthChart.drishti.*`); it introduces no new per-planet prose.

## Review Focus

- **Unknown birth time** (`timeKnown=false`, `k.lagna=null`, `k.planets=null`): charts, At-a-glance and GrahaEffects must render the existing "not calculated"/notice states, never crash — covered in Task 4 & Task 7 tests.
- **Sankranti / null sun or moon rashi** (candidates only): hero + at-a-glance fall back to candidate names — covered in Task 2 test (existing ResultsHero test retained).
- **A planet that aspects no house** (`drishtiOf` returns empty targets): GrahaEffects shows the placement with no aspect chips, not an empty/blank row — covered in Task 4 test.
- **Very long name (60 chars):** hero heading keeps `word-break:break-word` — existing ResultsHero test retained (Task 2).
- **New section order:** `KundaliResults.test.tsx` order assertions updated to the new order and still prove sequence — Task 7.

---

### Task 1: Shared visual system in `results.css.ts` + new section-title i18n keys

**Files:**
- Modify: `frontend/src/features/kundali/results/results.css.ts`
- Modify: `frontend/src/i18n/locales/en.json`

**Interfaces:**
- Produces CSS classes consumed by later tasks: `.bc` (page wrapper: gradient bg, max-width 1280, flex column, gap), `.bc-card` (the shared card), `.bc-title` (Cinzel heading), `.bc-sub`, `.bc-divh` (hairline), `.bc-grid-2` (two-column → one on ≤900px), `.bc-snap` (hairline-divided 4-col strip), `.bc-graha-grid` / `.bc-graha-row`, `.bc-chip`, `.bc-pill--exalt` / `.bc-pill--debil`, `.bc-key`, `.bc-cols3`, `.bc-pgrid`, `.bc-gt` (table), `.bc-btn-ghost`. Classnames are the contract for Tasks 2–6.
- Produces i18n keys: `kundali.results.sections.charts|glance|planets|plainWords|aiReading|short|profile|technical|deeper` and `kundali.results.sections.planetsCaption|chartsCaption|glanceCaption` with English values.

- [ ] **Step 1:** Add the keys above to `en.json` under `kundali.results.sections` with the English strings ("Your charts", "At a glance", "What your planets are doing", "Your chart in plain words", "AI astrology reading", "Your chart in short", "Your profile", "Technical details", "Go deeper", plus captions).
- [ ] **Step 2:** Rewrite `resultsCss` to define the classes in the Interfaces block using the fixed tokens from Global Constraints (translate the approved `polished-v3.html` CSS). Keep the existing `injectResultsCss()` export and `STYLE_ID` mechanism unchanged.
- [ ] **Step 3:** Run `npm --prefix frontend run build` (or `tsc`/vite build) is not needed yet; instead run the i18n test: `npm --prefix frontend test -- i18n` Expected: PASS (keys parse, no duplicate-key failures).
- [ ] **Step 4:** Commit. `git add frontend/src/features/kundali/results/results.css.ts frontend/src/i18n/locales/en.json && git commit -m "feat(birthchart): shared card visual system + section titles"`

---

### Task 2: Reorder `KundaliResults` and restyle `ResultsHero`

**Files:**
- Modify: `frontend/src/features/kundali/results/KundaliResults.tsx`
- Modify: `frontend/src/features/kundali/results/ResultsHero.tsx`
- Test: existing `__tests__/ResultsHero.test.tsx` (must stay green, unchanged)

**Interfaces:**
- Consumes Task 1 classes.
- Produces the new DOM order (section wrappers keep their testids): hero → `zone-chart`(charts) → at-a-glance → graha-effects → plain-words → ai-reading → summary(`kundali-summary`) → profile(`zone-profile`) → technical → `zone-deeper`. `KundaliResults` composes sections directly (ZoneDivider A/B/C labels removed); `ZoneA_Chart`/`ZoneB_Profile` are refactored in Tasks 3/6.

- [ ] **Step 1:** Wrap the hero markup in `.bc-card`, change the `<h1>` to Cinzel via class while **keeping the inline `wordBreak:"break-word"` style** and the `<img>`; keep all existing text/testids. Apply `.bc` wrapper + gradient to the page root (replace the inline `maxWidth:1100` style with the `.bc` class, max-width 1280).
- [ ] **Step 2:** Re-sequence the sections in `KundaliResults` render to the new order (above), pulling the pieces that Tasks 3/4/6 expose. Keep `onReset` button, disclaimer, and AskDivya in the final "Go deeper" card.
- [ ] **Step 3:** Run `npm --prefix frontend test -- ResultsHero` Expected: PASS (name heading, img, place text, 60-char word-break).
- [ ] **Step 4:** Commit.

---

### Task 3: Split `KundaliPanels` into Charts / At-a-glance / Technical sections + dignity key

**Files:**
- Modify: `frontend/src/features/kundali/KundaliPanels.tsx`
- Modify: `frontend/src/features/kundali/results/ZoneA_Chart.tsx`
- Modify: `frontend/src/features/kundali/BirthChartDiagram.tsx`
- Test: existing `__tests__/houseChart.test.tsx`, `__tests__/planetDrishti.test.tsx` (stay green)

**Interfaces:**
- Produces three exported presentational pieces (named exports from `KundaliPanels.tsx` or small sibling files): `ChartsSection` (D1/D9 + dignity colour key, keeps `kundali-charts`/`chart-d1`/`chart-d9` testids), `AtAGlance` (Lagna/Moon/Sun/Dasha strip using `.bc-snap`, keeps `lagna` testid), `TechnicalDetails` (Panchang `.bc-pgrid` + graha `.bc-gt` table, keeps `kundali-panchang`/`kundali-planets` testids). Consumed by `KundaliResults` via `ZoneA_Chart` refactor.

- [ ] **Step 1:** Refactor `KundaliPanels` so Panchang, Rashi, Charts, and Graha-table render as the three named pieces above (same data, same testids, restyled with Task 1 classes; drop the bordered `Panel`/`Card` wrappers). Keep the unknown-time notice and all uncertainty lists.
- [ ] **Step 2:** In `BirthChartDiagram`, add a small colour key (Exalted/Debilitated/Normal) under the charts using existing `signDignity`; do not change the SVG, tap-cards, or drishti logic.
- [ ] **Step 3:** Update `ZoneA_Chart` to expose/forward these pieces to `KundaliResults` in the new order (charts now top-level; technical near the bottom).
- [ ] **Step 4:** Run `npm --prefix frontend test -- houseChart planetDrishti` Expected: PASS.
- [ ] **Step 5:** Commit.

---

### Task 4: New `GrahaEffects` component (graha→house written breakdown)

**Files:**
- Create: `frontend/src/features/kundali/results/GrahaEffects.tsx`
- Test: Create `frontend/src/features/kundali/results/__tests__/GrahaEffects.test.tsx`

**Interfaces:**
- Consumes: `KundaliResult` (`k.planets`, `k.houses?.d1`), `drishtiOf`/`signDignity` from `../grahaInfo`, `useGlossary`, existing i18n fragments.
- Produces: `export default function GrahaEffects({ k }: { k: KundaliResult })`, rendering `data-testid="graha-effects"`; one `.bc-graha-row` per planet (in `GRAHA_ORDER`) with: planet name (glossary), house occupied (`houses[].name`) + sign + dignity pill when `signDignity` returns one, aspect chips from `drishtiOf(...).targets`, and a composed meaning line from `planetInfo.themes` + `houses.areas`. Returns `null` when `k.planets` is absent.

- [ ] **Step 1: Write the failing test** — render `GrahaEffects` with the `known` fixture (reuse `results/__tests__/fixtures.ts`): assert `graha-effects` present, that it lists all `k.planets.length` rows, that a planet with a known dignity shows the exalted/debilitated pill, and that a planet whose `drishtiOf` has no targets renders its row with no aspect chip (no crash). Add an unknown-time case: `GrahaEffects` with `unknown` fixture renders `null` or an empty-safe state.
- [ ] **Step 2:** Run `npm --prefix frontend test -- GrahaEffects` Expected: FAIL (module not found).
- [ ] **Step 3:** Implement `GrahaEffects` per the Produces contract, composing sentences only from existing translated fragments.
- [ ] **Step 4:** Run `npm --prefix frontend test -- GrahaEffects` Expected: PASS.
- [ ] **Step 5:** Wire `GrahaEffects` into `KundaliResults` at position 4 (after At-a-glance). Commit.

---

### Task 5: Restyle `KundaliGuide`, `KundaliAiReading`, `KundaliSummary`

**Files:**
- Modify: `frontend/src/features/kundali/KundaliGuide.tsx`
- Modify: `frontend/src/features/kundali/KundaliAiReading.tsx`
- Modify: `frontend/src/features/kundali/KundaliSummary.tsx`
- Test: existing `__tests__/kundaliGuide.test.tsx`, `__tests__/readingStructure.test.tsx` (stay green)

**Interfaces:** Consumes Task 1 classes. No prop or logic changes; `kundali-guide`, `kundali-ai-reading`, `kundali-summary` testids and all child testids retained.

- [ ] **Step 1:** Replace each component's outer `rounded-2xl border bg-[#FFF8F3]` box + nested item boxes with `.bc-card` + hairline-divided rows/`.bc-grid-2` (guide two-column; summary uses `.bc-cols3` for strengths/challenges/guidance). Headings become `font-home-serif`. AI button becomes the shared button style.
- [ ] **Step 2:** Run `npm --prefix frontend test -- kundaliGuide readingStructure` Expected: PASS.
- [ ] **Step 3:** Commit.

---

### Task 6: Restyle the profile zone (`ZoneB_Profile` and children)

**Files:**
- Modify: `frontend/src/features/kundali/results/ZoneB_Profile.tsx`
- Modify: `frontend/src/features/kundali/results/SunSignLifePathCards.tsx`
- Modify: `frontend/src/features/kundali/results/LifeAreaInsights.tsx`
- Modify: `frontend/src/features/kundali/KundaliGrowthGuide.tsx`

**Interfaces:** Consumes Task 1 classes. `zone-profile`, `growth-guide`, `lp-working` testids retained. No logic change.

- [ ] **Step 1:** Restyle these to the shared card/heading rhythm; remove nested box chrome. Keep the "Your profile" section heading + the "general guidance" caption (Task 1 keys).
- [ ] **Step 2:** Run `npm --prefix frontend test -- kundali` Expected: PASS for the profile-related suites.
- [ ] **Step 3:** Commit.

---

### Task 7: Update order test + full suite + visual check

**Files:**
- Modify: `frontend/src/features/kundali/results/__tests__/KundaliResults.test.tsx`

- [ ] **Step 1:** Update the order assertions to the new sequence: charts (`chart-d1`) before `graha-effects`, before `kundali-summary`, before `zone-profile`/`growth-guide`, before `zone-deeper`; keep the `lp-working`, `lagna` (unknown-time) and `onReset` click assertions.
- [ ] **Step 2:** Run `npm --prefix frontend test -- kundali` Expected: PASS (all kundali suites).
- [ ] **Step 3:** Run the full frontend unit suite `npm --prefix frontend test` Expected: PASS.
- [ ] **Step 4:** Commit.
