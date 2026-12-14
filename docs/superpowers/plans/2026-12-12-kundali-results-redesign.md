# Janam Kundali Results Redesign & Modularization — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Break the 966-line `pages/BirthChart.tsx` results view into small modular components grouped into three labelled zones, in a clear order, keeping every existing feature and the cream/gold brand.

**Architecture:** Extract results data, CSS, and each result section into `frontend/src/features/kundali/results/`. A thin `KundaliResults` orchestrator composes **Zone A "Your Chart"** (hero → summary/guide → `KundaliPanels` → AI reading), **Zone B "Your Profile"** (sun-sign + life-path cards → life-area insight tabs → growth guide), **Zone C "Go deeper"** (disclaimer → Ask Divya → reset), separated by a labelled divider. `BirthChart.tsx` keeps only the form/loading/phase orchestration and `generate()`.

**Tech Stack:** React 18 + TypeScript, Vite, Vitest + Testing Library, react-i18next, Tailwind + an injected `<style>` string.

**Spec:** `docs/superpowers/specs/2026-12-12-kundali-results-redesign-design.md`

## Global Constraints

- Scope is the **results view only**; the input form and `generate()` calculation flow keep identical behavior.
- **Keep every result feature** — regroup/restyle only, remove nothing.
- Preserve all existing `data-testid` values: `bc-results`, `kundali-panels`, `kundali-summary`, `kundali-panchang`, `surya-rashi`, `chandra-rashi`, `janma-nakshatra`, `lagna`, `kundali-planets`, `kundali-time-notice`, `lp-working`.
- Preserve existing i18n keys; new strings use `t("key", { defaultValue: "English" })` (existing pattern). No hardcoded user-facing English outside `defaultValue`.
- Keep palette: cream `#F5E9D6`/`#FBF5EC`/`#FFFBF3`, gold `#f5c518`/`#ffaa00`, brown `#592209`/`#301607`/`#4A2E1F`/`#6B4A37`. **No white / near-white text on beige** (enforced by test).
- Reuse existing components unchanged: `KundaliPanels`, `KundaliSummary`, `KundaliGuide`, `KundaliAiReading`, `KundaliGrowthGuide`, `BirthChartDiagram`.
- Test command (run from `frontend/`): `npm test` (= `vitest run`). Target one file: `npx vitest run src/features/kundali/__tests__/kundali.test.tsx`.
- Results CSS stays injected into `document.head` via the existing `createElement("style")` pattern — relocated, not re-architected.

## Review Focus

- **Unknown birth time** (`kundali.lagna/planets/dasha === null`, `moon.rashi === null`): the results page must render without crashing — hero shows the Moon-unknown line, Zone A shows `KundaliPanels` unknown state, Zone B still renders. → test in Task 7.
- **Sankranti / two-candidate Sun sign** (`sun.rashi === null`, uses `candidates[0]`): hero artwork and sign text must still resolve a zodiac. → test in Task 3.
- **Very long name** (60 chars): hero name must wrap, not overflow (existing `wordBreak`). → assertion in Task 3.
- **Hindi locale**: zone labels and reordered sections render in `hi` without missing-key crashes — new zone copy uses `defaultValue`, so it renders in any locale; the existing `kundali.test.tsx` "Birth chart calculation settings" test already renders the full page in `hi` after the reorder and must stay green. → covered by that test (verify in Task 7/8).
- **Source-string tests pinned to `BirthChart.tsx`** (`kundali.test.tsx` "page source" describe): the white-text check slices `resultsCss`→`BcDivider`; after extraction that slice is empty. Must be re-pointed to `results.css.ts`. → Task 2.

---

### Task 1: Extract results data & helpers

**Files:**
- Create: `frontend/src/features/kundali/results/resultsData.ts`
- Create: `frontend/src/features/kundali/results/__tests__/resultsData.test.ts`
- Modify: `frontend/src/pages/BirthChart.tsx` (remove the moved declarations, import from new module)

**Interfaces:**
- Produces: `INSIGHT_TABS`, `INSIGHT_EXTRA`, `getInsightText(category: string, zodiac: string, name: string, lifePath: number): string`, `LIFE_PATH_TRAITS`, `ZODIAC_SYMBOLS`, `ZODIAC_IMAGES`, `ZODIAC_HERO_TRAITS`, `RASHI_BY_SIGN`, `lifePathWorking(dob: string): string[]`, `formatCoord(v: number, pos: string, neg: string): string`, `getLP(dob: string): number`. (Move verbatim from `BirthChart.tsx`; keep asset imports with them.)

- [ ] **Step 1: Write the failing test** in `resultsData.test.ts`:
```ts
import { lifePathWorking, getInsightText, getLP } from "../resultsData";
test("lifePathWorking shows the digit-sum steps", () => {
  expect(lifePathWorking("2000-04-06")).toEqual(["2 + 0 + 0 + 0 + 0 + 4 + 0 + 6 = 12", "1 + 2 = 3"]);
});
test("getLP reduces to a single digit / master number", () => { expect(getLP("2000-04-06")).toBe(3); });
test("getInsightText falls back to Leo for an unknown sign", () => {
  expect(getInsightText("career", "Nonsense", "Asha", 7)).toContain("Asha");
});
```
- [ ] **Step 2: Run** `npx vitest run src/features/kundali/results/__tests__/resultsData.test.ts` — Expected: FAIL (module not found).
- [ ] **Step 3:** Create `resultsData.ts` by moving the listed declarations out of `BirthChart.tsx` verbatim (including the `zodiac-gold` and `insights` asset imports and the `i18n`/translation calls inside `getInsightText`). In `BirthChart.tsx`, delete them and `import { ... } from "@/features/kundali/results/resultsData"`.
- [ ] **Step 4: Run** the new test (PASS) and `npx vitest run src/features/kundali/__tests__/kundali.test.tsx` (still PASS).
- [ ] **Step 5: Commit** `git commit -m "refactor(kundali): extract results data and helpers into resultsData.ts"`

---

### Task 2: Extract results CSS & relocate the source-string test

**Files:**
- Create: `frontend/src/features/kundali/results/results.css.ts`
- Modify: `frontend/src/pages/BirthChart.tsx` (remove `resultsCss`, import + inject from module)
- Modify: `frontend/src/features/kundali/__tests__/kundali.test.tsx:120-135` ("page source" describe)

**Interfaces:**
- Produces: `export const resultsCss: string` and a side-effect-free `injectResultsCss(): void` that appends the `<style>` once (idempotent via an `id`). The `.bcp-*` rules currently in the `resultsCss` template move here.

- [ ] **Step 1: Rewrite the failing test** — replace the `kundali.test.tsx` "page source" white-text assertion so it imports the string from the module instead of slicing `BirthChart.tsx`:
```ts
import { resultsCss } from "../results/results.css";
it("has no white or near-white text in the results CSS", () => {
  expect(resultsCss).not.toMatch(/rgba\(255,\s?255,\s?255/);
  expect(resultsCss.toLowerCase()).not.toContain("#f8f8f8");
});
```
Keep the separate "calls the Vedic backend" test as-is (it reads `generate` from `BirthChart.tsx`, which stays).
- [ ] **Step 2: Run** `npx vitest run src/features/kundali/__tests__/kundali.test.tsx` — Expected: FAIL (cannot import `results/results.css`).
- [ ] **Step 3:** Move the `resultsCss` template (and the `.bcp-*` rules) into `results.css.ts`; export it and `injectResultsCss`. In `BirthChart.tsx`, delete the `<style>{resultsCss}</style>` usage and call `injectResultsCss()` (or render `<style>{resultsCss}</style>` from the import) in the results path.
- [ ] **Step 4: Run** the file (PASS) then full `npm test` (PASS).
- [ ] **Step 5: Commit** `git commit -m "refactor(kundali): extract results CSS and repoint source test"`

---

### Task 3: Extract `ResultsHero`

**Files:**
- Create: `frontend/src/features/kundali/results/ResultsHero.tsx`
- Create: `frontend/src/features/kundali/results/__tests__/ResultsHero.test.tsx`
- Modify: `frontend/src/pages/BirthChart.tsx` (replace inline hero JSX with `<ResultsHero .../>`)

**Interfaces:**
- Consumes: `resultsData` (Task 1), `useZodiacText`, `useGlossary`.
- Produces: `ResultsHero({ name, zodiac, lifePath, dob, time, place, kundali }: ResultsHeroProps)` where the prop types match the existing `chartData` fields. Renders the current `.bcp-hero` block (name, rashi line, `heroDesc`, born/place facts, zodiac art).

- [ ] **Step 1: Write the failing test** (wrap in `MemoryRouter`):
```tsx
test("renders the name, a resolved zodiac and birth facts", () => {
  render(<MemoryRouter><ResultsHero name="Asha" zodiac="Leo" lifePath={7}
    dob="2000-08-15" time="" place={{ name: "Delhi", country: "India", latitude: 28.6, longitude: 77.2, timezone: "Asia/Kolkata" }}
    kundali={null} /></MemoryRouter>);
  expect(screen.getByRole("heading", { name: /Asha/ })).toBeInTheDocument();
  expect(screen.getByRole("img")).toBeInTheDocument();
});
test("a 60-char name still renders in the heading", () => { /* render with 'A'.repeat(60); expect heading present */ });
```
- [ ] **Step 2: Run** `npx vitest run src/features/kundali/results/__tests__/ResultsHero.test.tsx` — Expected: FAIL.
- [ ] **Step 3:** Create `ResultsHero.tsx` by moving the `.bcp-hero` JSX from `Results`. Keep the `zodiac` resolution exactly as the page computes it (caller passes the already-resolved `zodiac`, so the Sankranti `candidates[0]` fallback stays in `generate()`). Keep `wordBreak` on the name.
- [ ] **Step 4: Run** the test (PASS) + `kundali.test.tsx` (PASS).
- [ ] **Step 5: Commit** `git commit -m "refactor(kundali): extract ResultsHero"`

---

### Task 4: Extract `SunSignLifePathCards`

**Files:**
- Create: `frontend/src/features/kundali/results/SunSignLifePathCards.tsx`
- Create: `frontend/src/features/kundali/results/__tests__/SunSignLifePathCards.test.tsx`
- Modify: `frontend/src/pages/BirthChart.tsx`

**Interfaces:**
- Produces: `SunSignLifePathCards({ zodiac, lifePath, dob }: { zodiac: string; lifePath: number; dob: string })`. Renders the current `.bcp-two` two-card row, including the `data-testid="lp-working"` block.

- [ ] **Step 1: Write the failing test**:
```tsx
test("shows the life-path working steps", () => {
  render(<MemoryRouter><SunSignLifePathCards zodiac="Leo" lifePath={3} dob="2000-04-06" /></MemoryRouter>);
  expect(screen.getByTestId("lp-working")).toHaveTextContent("= 3");
});
```
- [ ] **Step 2: Run** the test file — Expected: FAIL.
- [ ] **Step 3:** Move the `.bcp-two` JSX into the component (both the Surya card and the Life Path card). Pull `sign`, `rashiName`, `working` locals in from `resultsData`/`zodiacSigns`.
- [ ] **Step 4: Run** test (PASS) + `kundali.test.tsx` (PASS).
- [ ] **Step 5: Commit** `git commit -m "refactor(kundali): extract SunSignLifePathCards"`

---

### Task 5: Extract `LifeAreaInsights`

**Files:**
- Create: `frontend/src/features/kundali/results/LifeAreaInsights.tsx`
- Create: `frontend/src/features/kundali/results/__tests__/LifeAreaInsights.test.tsx`
- Modify: `frontend/src/pages/BirthChart.tsx`

**Interfaces:**
- Produces: `LifeAreaInsights({ zodiac, name, lifePath }: { zodiac: string; name: string; lifePath: number })`. Owns its own `insightTab` `useState` (moved off the page). Renders the tabs + active panel (`.bcp-insight`).

- [ ] **Step 1: Write the failing test**:
```tsx
test("switches the panel when a tab is clicked", () => {
  render(<LifeAreaInsights zodiac="Leo" name="Asha" lifePath={7} />);
  fireEvent.click(screen.getByRole("tab", { name: /Career/i }));
  expect(screen.getByRole("tabpanel")).toHaveTextContent(/Asha/);
});
```
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3:** Move the Detailed Insights block + its `insightTab` state and `INSIGHT_TABS`/`getInsightText`/`INSIGHT_EXTRA` usage into the component.
- [ ] **Step 4: Run** test (PASS) + `kundali.test.tsx` (PASS).
- [ ] **Step 5: Commit** `git commit -m "refactor(kundali): extract LifeAreaInsights"`

---

### Task 6: Zone divider + zone wrappers with labels

**Files:**
- Create: `frontend/src/features/kundali/results/ZoneDivider.tsx`
- Create: `frontend/src/features/kundali/results/__tests__/ZoneDivider.test.tsx`
- Add zone-label i18n keys usage (via `defaultValue`), no locale-file edits required.

**Interfaces:**
- Produces: `ZoneDivider({ label, caption }: { label: string; caption?: string })` — a labelled separator used between Zone A and Zone B, palette-compliant (brown on cream, no white).

- [ ] **Step 1: Write the failing test**:
```tsx
test("renders the zone label and caption", () => {
  render(<ZoneDivider label="Your Profile" caption="General guidance for your sign & number" />);
  expect(screen.getByText("Your Profile")).toBeInTheDocument();
  expect(screen.getByText(/General guidance/)).toBeInTheDocument();
});
test("uses no white text", () => {
  const { container } = render(<ZoneDivider label="X" />);
  expect(container.innerHTML).not.toMatch(/#fff|rgb\(255,\s?255,\s?255/i);
});
```
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3:** Implement `ZoneDivider` (heading + optional caption + hairline rule, brand palette).
- [ ] **Step 4: Run** test (PASS).
- [ ] **Step 5: Commit** `git commit -m "feat(kundali): add ZoneDivider for results zones"`

---

### Task 7: `KundaliResults` orchestrator (compose zones in order)

**Files:**
- Create: `frontend/src/features/kundali/results/KundaliResults.tsx`
- Create: `frontend/src/features/kundali/results/__tests__/KundaliResults.test.tsx`
- Modify: `frontend/src/pages/BirthChart.tsx` (replace the whole `Results` function with `<KundaliResults data={chartData} onReset={...} />`)

**Interfaces:**
- Consumes: `ResultsHero`, `KundaliSummary`, `KundaliGuide`, `KundaliPanels`, `KundaliAiReading`, `SunSignLifePathCards`, `LifeAreaInsights`, `KundaliGrowthGuide`, `ZoneDivider`, `AskDivyaSection`, `injectResultsCss`.
- Produces: `KundaliResults({ data, onReset }: { data: ChartData; onReset: () => void })` where `ChartData = { name; zodiac; lifePath; dob; time; place; kundali }`. Root keeps `data-testid="bc-results"`. Render order:
  1. `ResultsHero`
  2. **Zone A** (only when `kundali`): `KundaliSummary` → `KundaliGuide` → chart-details heading + `KundaliPanels` → `KundaliAiReading`
  3. `ZoneDivider` label="Your Profile"
  4. **Zone B**: `SunSignLifePathCards` → `LifeAreaInsights` → `KundaliGrowthGuide` (when `kundali`)
  5. **Zone C**: disclaimer → `AskDivyaSection` (when `kundali`) → reset button

- [ ] **Step 1: Write the failing tests** using the existing `known`/`unknown` fixtures style:
```tsx
test("renders all zones in order for a known-time chart", () => {
  render(<MemoryRouter><KundaliResults data={{ name:"Asha", zodiac:"Leo", lifePath:7, dob:"2000-08-15", time:"12:30 PM", place, kundali: known }} onReset={()=>{}} /></MemoryRouter>);
  const root = screen.getByTestId("bc-results");
  const html = root.innerHTML;
  // Zone A chart appears before the Zone B profile divider
  expect(html.indexOf('data-testid="kundali-panels"')).toBeLessThan(html.indexOf("Your Profile"));
  expect(screen.getByTestId("lp-working")).toBeInTheDocument();
});
test("unknown-time chart still renders without crashing", () => {
  render(<MemoryRouter><KundaliResults data={{ name:"Asha", zodiac:"Leo", lifePath:7, dob:"2000-08-15", time:"", place, kundali: unknown }} onReset={()=>{}} /></MemoryRouter>);
  expect(screen.getByTestId("lagna")).toHaveTextContent("Not calculated");
  expect(screen.getByTestId("bc-results")).toBeInTheDocument();
});
```
(Lift `known`/`unknown`/`panchang`/`place` fixtures into a shared `results/__tests__/fixtures.ts` so this and `kundali.test.tsx` reuse them; DRY.)
- [ ] **Step 2: Run** `npx vitest run src/features/kundali/results/__tests__/KundaliResults.test.tsx` — Expected: FAIL.
- [ ] **Step 3:** Implement `KundaliResults` composing the components in the order above, with `ZoneDivider` between A and B, keeping the `r-sec`/spacing classes and consistent vertical rhythm. Replace `Results` usage in `BirthChart.tsx`.
- [ ] **Step 4: Run** the new file + `npm test` (all PASS).
- [ ] **Step 5: Commit** `git commit -m "feat(kundali): compose results into labelled zones via KundaliResults"`

---

### Task 8: Thin `BirthChart.tsx`, delete dead CSS, verify end-to-end

**Files:**
- Modify: `frontend/src/pages/BirthChart.tsx` (should now contain: imports, `App`, `generate()`, form JSX, `BcDivider`, `Loading`, `PlaceInput`, `Starfield`, global chrome CSS only)
- Modify: the injected global `css` string in `BirthChart.tsx` (remove verified-dead rules)

**Interfaces:** none new.

- [ ] **Step 1:** For each candidate dead class (`.arch-*`, `.dna-*`, `.powers-*`, `.shadow-*`, `.tl-*`, `.p-item/.p-sym/.p-name/.p-score/.p-panel*/.p-trait*`, `.aura-*`, `.lucky-*`, `.gauge-*`, `.pyears-*`, `.py-*`, `.forecast-*`, `.f-tab*`, `.fc-*`, `.scoreboard`, `.sb-*`, `.wow-*`, `.share-*`, `.chat-*`, `.purpose-*`), run a repo grep to confirm zero usages:
  Run: `cd frontend && grep -rEl "arch-grid|dna-row|powers-grid|shadow-card|tl-wrap|aura-glow|lucky-item|gauge-item|pyears|forecast-grid|scoreboard|wow-wrap|share-card|chat-wrap|purpose-hero" src` — Expected: no file (or only `BirthChart.tsx`'s own CSS definition).
- [ ] **Step 2:** Delete only the classes confirmed unused in Step 1 from the global `css` string. Leave starfield/nebula/form/loader rules.
- [ ] **Step 3: Run** full `npm test` — Expected: all PASS (source-string "no white text" test now reads `results.css.ts`; "Vedic backend" test still finds `generate` in the page).
- [ ] **Step 4: Verify in the real app** (`superpowers:verification-before-completion` / `/run`): start the frontend, submit a birth chart with a known time and one without, confirm Zone A (chart) renders before the "Your Profile" divider, all sections present, no console errors, mobile width intact.
- [ ] **Step 5: Commit** `git commit -m "refactor(kundali): slim BirthChart page and remove dead results CSS"`

---

## Notes for resuming devs/agents
- Update the **Change Log** in the design doc after each task.
- If the form is later extracted too (optional, out of this plan's scope), keep `#bc-first`/`#bc-day`/… ids and the `details` settings block intact — the `kundali.test.tsx` settings test depends on them.
