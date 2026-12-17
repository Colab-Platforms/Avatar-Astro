# Birth Chart results — UI redesign (design doc)

**Date:** 2026-12-14
**Status:** Approved (visual direction confirmed via visual-companion mockups `polished-v3.html`)
**Scope:** `frontend/src/features/kundali/**` results view only.

## Intent & why

The Janam Kundali results page is functionally rich but reads as cluttered and
poorly ordered:
- The actual **charts (D1/D9) are buried** third, inside the "Chart details" panel.
- **"Your chart in short"** (the summary) sits at the very top, where the user
  wants it at the bottom.
- Everything is wrapped in **flat, bordered, nested boxes** with uppercase DM Sans
  headings — off-theme vs. the app's "Rose Gold Elegance" system, and visually noisy.
- There is **no always-visible explanation** of which graha sits in / aspects
  which house; that insight is only reachable by tapping the interactive diagram.

Goal: make the page look polished and professional, on-theme, chart-first, with a
clear reading order and a plain-language graha→house breakdown.

## Hard constraint

**UI and layout only. No functionality, data, or interactive working is removed.**
All nine grahas, the full Panchang, the Rashi grid, the complete graha table, the
D1/D9 interactive tap-cards, drishti/aspect highlighting, dignity, dasha, the AI
reading, glossary, and translations are all preserved. Behaviour is unchanged;
only presentation and section order change.

## Non-goals / anti-goals

- No changes to the kundali engine, API, billing, or data shapes.
- No new astrological calculations — the new breakdown is built **only** from data
  the server already returns (`k.planets`, `k.houses.d1`, `drishtiOf`, `signDignity`).
- Not a content rewrite of existing readings; existing i18n copy is reused.
- Failure = any existing detail or interaction disappears, or tests regress.

## Approaches considered

- **A — Restyle in place (chosen).** Keep every component and its logic; reorder
  them, replace the injected CSS + per-component box chrome with the app's
  `.ratna-card` system and Cinzel headings, add one new presentational component
  for the graha→house list. Lowest risk, reuses all working logic and tests.
- **B — Snapshot-first rebuild.** More aggressive restructure (hero chart, collapse
  technical into a drawer). Rejected: more churn, and the drawer hid detail the
  user wants visible.
- **C — Tabbed.** Rejected: hides content and fights the "charts first, then
  explanation, then summary" scroll order the user asked for.

## Visual system (from `src/index.css` "Rose Gold Elegance" + `features/ratna/ratna.css`)

- Page background: `linear-gradient(135deg,#FFF4EC,#FCEAE1,#F5DCD0)`.
- One card style everywhere (the `.ratna-card` pattern): `#FFF8F3`, radius 16px,
  `1px solid rgba(84,32,46,.22)`, shadow `0 2px 14px rgba(84,32,46,.06)`.
- Section headings: `font-home-serif` (Cinzel), semibold, **sentence case**,
  `#54202e` — replacing the uppercase DM Sans headings.
- **No boxes inside boxes.** Internal data uses hairline dividers, label/value
  grids, divided columns, and tables — never nested mini-cards.
- Primary button: existing `.ratna-btn` style. Content width ~1280px with small
  side padding (use the width; dense sections go two-column on wide screens).
- Staggered reveal via the existing `ratna-reveal` / `--i` pattern (optional).

## New page order (replaces the A/B/C zones)

1. **Hero** — name, Moon/Sun sign, life-path, blurb, birth facts, zodiac art (card).
2. **Your charts** — D1 & D9 interactive diagrams + "tap any planet/house" hint +
   exalted/debilitated/normal colour key. (Moved to top.)
3. **At a glance** — Lagna · Moon (Janma) Rashi · Sun (Surya) Rashi · current Dasha,
   as a hairline-divided 4-column strip (one card).
4. **What your planets are doing** — NEW always-visible graha→house breakdown: for
   each of the nine grahas, the house it occupies (+ sign + dignity pill), the
   houses it aspects (chips, from `drishtiOf`/`houses[].aspectedBy`), and a
   plain-language meaning. Two columns on wide screens.
5. **Your chart in plain words** — existing `KundaliGuide`, de-boxed (hanging
   "In your chart / Traditionally" labels), two columns on wide screens.
6. **AI astrology reading** — existing `KundaliAiReading`, de-boxed.
7. **Your chart in short** — existing `KundaliSummary`, moved to the bottom.
8. **Your profile** — existing ZoneB (`SunSignLifePathCards`, `LifeAreaInsights`,
   `KundaliGrowthGuide`), restyled to the same card rhythm.
9. **Technical details** — Panchang (clean label/value grid) + full graha table,
   fully visible (no drawer), restyled.
10. **Go deeper** — disclaimer, Ask Divya, "new profile" (ghost button).

## Components touched

- `results/KundaliResults.tsx` — new section order; drop A/B/C `ZoneDivider`
  structure in favour of titled cards.
- `results/results.css.ts` — rewrite to the card system, gradient, Cinzel headings,
  two-column grids, snapshot/graha/plain-words/technical layouts.
- `results/ResultsHero.tsx` — hero as a card, Cinzel title, tightened facts.
- `results/ZoneA_Chart.tsx`, `results/ZoneB_Profile.tsx` — reorganised into the new
  order (zone wrappers may be flattened into `KundaliResults`).
- `KundaliPanels.tsx` — split presentation: charts → section 2; rashi/dasha →
  "At a glance"; panchang + graha table → "Technical details". No data changes.
- `BirthChartDiagram.tsx` — keep interactive behaviour; add the dignity colour key
  under the charts (data from existing `signDignity`).
- `KundaliSummary.tsx`, `KundaliGuide.tsx`, `KundaliAiReading.tsx`,
  `KundaliGrowthGuide.tsx`, `SunSignLifePathCards.tsx`, `LifeAreaInsights.tsx` —
  restyle to the shared card/heading system; no logic change.
- **NEW** `results/GrahaEffects.tsx` (or similar) — the graha→house written list,
  built from existing data + glossary + i18n.

## Left to the builder

- Exact new i18n keys for section titles ("Your charts", "At a glance", "What your
  planets are doing", "Technical details") and the graha→house sentence templates,
  added to the existing i18n resources (all languages, following current patterns).
- Whether to keep the staggered reveal animation (nice-to-have).
- Keep every existing `data-testid` so current tests keep passing; update tests only
  where a DOM container legitimately moved.
