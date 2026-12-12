# Janam Kundali — Results Page Redesign & Modularization

**Status:** Implemented (Tasks 1–8) — verified with TypeScript, Vite build, and Kundali test suite
**Date:** 2026-12-12
**Owner:** (resumable by any dev/agent — see Change Log at bottom)
**Scope boundary:** Results view of the Janam Kundali feature only. The input form and the rest
of the app are out of scope for behavior changes.

---

## 1. Intent & why

The Janam Kundali **results screen** currently reads as ~15 near-identical cream/gold cards in an
order that interleaves two different systems, so users can't tell what is precise and personal from
what is generic. The goal is to make the results read like **one coherent, designed report** with a
clear narrative spine, and to **break the single 966-line page file into modular components** following
standard frontend practice, so the code is maintainable and other devs/agents can extend it.

This is also material the business wants to **pitch as a credible, rigorous product** — so the design
must visibly separate the engine-calculated Vedic chart (the real differentiator) from general
sign/numerology guidance, without implying the latter is as precise.

## 2. Goals

- Re-sequence the results into a clear information architecture (three zones; see §6).
- Establish real **visual hierarchy**: zone headers, consistent card tiers, a labelled divider
  between "calculated for you" and "general guidance."
- **Modularize** `frontend/src/pages/BirthChart.tsx` (966 lines) into small, co-located,
  single-responsibility components + extracted data and styles.
- Preserve **every feature** currently on the results page — nothing removed, only regrouped/restyled.
- Keep the existing **cream-and-gold brand** visual language (Approach A, not a visual redesign).
- Remove dead CSS that is defined but no longer rendered.

## 3. Non-goals

- No change to the input form's behavior or the calculation/API (results page only).
- No new visual design system / token overhaul (that was Approach B, rejected).
- No change to the backend kundali engine, AI reading, or i18n keys' meanings.
- No change to `BirthChartEducation` content or `AskDivyaSection` behavior.

## 4. Anti-goals (would make this a failure even if it "works")

- Removing or hiding any existing result feature.
- Making the generic Western/numerology content look as authoritative as the calculated chart
  (the whole point is to distinguish them).
- Trading the 966-line file for a few 300-line files — modules must be genuinely small and focused.
- Breaking existing tests (`frontend/src/features/kundali/__tests__/*`, `pages/__tests__/home.test.tsx`)
  or the `data-testid` hooks those tests rely on.

## 5. Constraints

- **Stack:** React + TypeScript + Vite, react-i18next, Tailwind utility classes AND a large inline
  `<style>` CSS string injected into `document.head`. Existing kundali result components already live
  under `frontend/src/features/kundali/` and use Tailwind.
- **i18n:** All user-facing strings already go through `t(...)` / glossary `g(...)`. New components must
  preserve existing translation keys; no hardcoded English.
- **Test IDs:** Preserve existing `data-testid` values (`bc-results`, `kundali-panels`, `surya-rashi`,
  `lp-working`, `birthchart-loader`, etc.). Tests assert on these.
- **Auth/billing:** untouched. Calculation flow in `App.generate()` stays as-is.
- The deterministic chart components (`KundaliPanels`, `KundaliSummary`, `KundaliGuide`,
  `KundaliAiReading`, `KundaliGrowthGuide`, `BirthChartDiagram`) already exist and are reused, not rewritten.

## 6. Information architecture (approved)

Every current feature is kept; only grouped and ordered.

**Zone A — "Your Chart" (precise, calculated for you)**
1. Hero — name, Lagna/Moon/Sun rashi, birth facts (date, time, place), zodiac artwork
2. `KundaliSummary` + `KundaliGuide`
3. Chart diagrams — `BirthChartDiagram` D1 & D9
4. Grahas table (sign, house, nakshatra, dignity)
5. Dasha (current mahadasha/antardasha)
6. Panchang (birth almanac)
7. `KundaliAiReading` (AI reading of this chart)

> Items 3–6 are the internals of the current `KundaliPanels`. Panels already renders Panchang → Rashi →
> Charts → Grahas+Dasha. We keep `KundaliPanels` as the Zone A chart body; the redesign reorders/visually
> tiers within it only if low-risk, otherwise leaves Panels intact and focuses sequencing at the zone level.

**Zone B — "Your Profile" (general guidance, clearly labelled as sign/number based)**
8. Sun sign + Life Path cards
9. Life-area insights tabs (Love / Career / Money / Health / Spirituality)
10. `KundaliGrowthGuide`

**Zone C — "Go deeper"**
11. Disclaimer → `AskDivyaSection` (Ask Divya chat) → "New profile" reset button

A clear labelled divider separates Zone A from Zone B so users see which part is calculated vs. general.

## 7. Approaches considered

- **A — Modular refactor + IA reorder + hierarchy pass (CHOSEN).** Split the page into small components,
  extract CSS and data, apply consistent sectioning within the existing cream/gold look. Satisfies all
  three constraints (keep features, results-only, modular) at low risk.
- **B — Full visual redesign + modular refactor (REJECTED).** Adds a new visual language/tokens. Exceeds
  the "results page only / keep features" scope and risks drifting from the rest of the app.
- **C — Reorder only, no modularization (REJECTED).** Fails the explicit modular-architecture requirement.

## 8. Decided architecture (the "how")

### 8.1 Target file structure
Create `frontend/src/features/kundali/results/`:

```
results/
  KundaliResults.tsx        // thin orchestrator: renders Zone A/B/C in order; owns insightTab state
  ResultsHero.tsx           // name, rashi line, birth facts, zodiac art
  ZoneA_Chart.tsx           // "Your Chart" zone wrapper: summary, guide, KundaliPanels, AI reading
  ZoneB_Profile.tsx         // "Your Profile" zone wrapper: sun-sign+lifepath cards, insights tabs, growth guide
  SunSignLifePathCards.tsx  // the two-card row (Zone B item 8)
  LifeAreaInsights.tsx      // the tabbed Love/Career/Money/Health/Spirituality panel (item 9)
  ZoneDivider.tsx           // labelled divider between calculated vs general
  results.css.ts            // extracted CSS string(s) for the results view (replaces inline blob)
  resultsData.ts            // INSIGHT_TABS, INSIGHT_EXTRA, getInsightText, LIFE_PATH_TRAITS,
                            // ZODIAC_* maps, lifePathWorking, RASHI_BY_SIGN, formatCoord
```

- `frontend/src/pages/BirthChart.tsx` becomes a **thin page**: phase state (form/loading/results),
  `generate()` calculation call, and composition of `<BirthDetailsForm/>`, `<Loading/>`, `<KundaliResults/>`,
  `<BirthChartEducation/>`. (Form extraction is optional/stretch since scope is results-only; if the form
  is left inline, that is acceptable — the mandate is to modularize the **results** path.)
- Shared tiny primitives used across the results view (section heading, card) go in
  `results/` as local components, not a global design system (that would be Approach B).

### 8.2 CSS handling
- Move the results-specific rules out of the giant injected `css` string in `BirthChart.tsx` into
  `results.css.ts` (or co-located). The global page chrome (starfield, nebula, form) CSS stays with
  whatever still renders it.
- **Delete dead CSS**: `.arch-*`, `.dna-*`, `.powers-*`, `.shadow-*`, `.tl-*`, `.planet-*` (p-item…),
  `.aura-*`, `.lucky-*`, `.gauge-*`, `.pyears-*/.py-*`, `.forecast-*/.fc-*`, `.scoreboard/.sb-*`,
  `.wow-*`, `.share-*`, `.chat-*` — **only after grepping** each class to confirm it is not rendered
  anywhere (builder must verify per-class before deleting; see §9).

### 8.3 Visual hierarchy rules (within existing brand)
- Zone headers: a new tier above the current per-section `sectionTitle`, with the zone label and a
  one-line descriptor ("Calculated from your birth details" / "General guidance for your sign & number").
- Card tiers: primary (chart data) vs secondary (general guidance) differentiated by a subtle,
  consistent treatment (e.g. secondary cards slightly flatter/lower-contrast) — exact values to be set
  during implementation using the `ui-ux-pro-max` / `frontend-design` skills.
- Consistent vertical rhythm between sections (replace the ad-hoc `marginBottom:40/56` mix with one scale).

### 8.4 State & props
- `KundaliResults` receives the existing `chartData` shape `{name,zodiac,lifePath,dob,time,place,kundali}`
  and `onReset`. It owns the `insightTab` state (currently in `Results`). Zone components receive plain props;
  no new global state, no context.

## 9. What's left to the builder

- Use **TDD** (`superpowers:test-driven-development`): existing kundali tests must stay green; add/adjust
  tests for extracted components where behavior moves, keeping `data-testid`s stable.
- Before deleting any CSS class, **grep the whole `frontend/src`** for its usage and confirm zero renders.
- Decide exact spacing/type/contrast values for the hierarchy using the UI design skills; keep the
  cream (#F5E9D6/#FBF5EC) + gold (#f5c518/#ffaa00) + brown (#592209/#301607) palette already in use.
- Confirm whether to also extract the form (`BirthDetailsForm`, `PlaceInput`, `Loading`) — allowed as a
  low-risk bonus since it reduces the page file, but not required by scope. Keep behavior identical if so.
- Verify responsive behavior at mobile widths (existing media queries at 500/600/700/900px) still hold
  after regrouping.
- Run the app and visually verify the new order/zones (`/run` or `superpowers:verification-before-completion`)
  before claiming done.

## 10. Settled builder-check calls (my calls, flagged for human to sanity-check)
- **Style injection mechanism unchanged.** The results CSS stays injected into `document.head` via the
  same `document.createElement("style")` pattern already used; `results.css.ts` only relocates the string,
  it does not switch to CSS modules or a different loading strategy. Keeps behavior identical, low risk.
- **New zone-label strings use `defaultValue` fallback.** The new Zone A/B headers and divider copy go
  through `t("kundali.results.zoneX...", { defaultValue: "English text" })` — the exact pattern already
  pervasive in `BirthChart.tsx`. English renders immediately; translating the handful of new keys across
  the 10 locale files is a non-blocking follow-up, not part of this change.
- **Global page chrome CSS (starfield, nebula, form, loader) is NOT moved** — only results-view rules
  migrate to `results.css.ts`. Prevents breaking the still-inline form.

## 11. Open questions for the human (none blocking)
- None currently. Content-mix resolved: keep all features, group into labelled zones (§6).

---

## Change Log (append newest at top as work proceeds)
- 2026-12-12 — Tasks 2–8 completed: extracted `results.css.ts`, `results/types.ts`, `ResultsHero.tsx`, `SunSignLifePathCards.tsx`, `LifeAreaInsights.tsx`, `ZoneDivider.tsx`, `ZoneA_Chart.tsx`, `ZoneB_Profile.tsx`, and `KundaliResults.tsx`; thinned `pages/BirthChart.tsx` and removed verified-dead results CSS; lifted shared test fixtures to `results/__tests__/fixtures.ts` and added unit/integration tests for each extracted module.
- 2026-12-12 — Task 1 completed: extracted `resultsData.ts` + `resultsData.test.ts` (commit `64447fc`).
- 2026-12-12 — Design approved (Approach A, results-only, keep all features, modular). Implementation
  not yet started. Next step: implementation plan via `superpowers:writing-plans`.
