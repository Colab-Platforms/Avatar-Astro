# Palmistry Results + Interpretation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show only actually-detected palm lines in the results UI, and produce a real rule-engine interpretation from an auto-detected palm by promoting user-accepted detections to definitive evidence.

**Architecture:** Entirely frontend-side. A new pure helper promotes `AUTOMATICALLY_DETECTED` lines to `USER_CONFIRMED` (deriving characteristics from the path via the existing `measureTrace`) at the moment the user clicks Generate. The unchanged backend engine then interprets them. Two UI surfaces are filtered to detected/uncertain lines, with the old full-list rendering commented out.

**Tech Stack:** React + TypeScript, Vitest (`vitest run`), react-i18next. No backend changes.

**Spec:** `docs/superpowers/specs/2026-12-14-palmistry-results-interpretation-design.md`

## Global Constraints

- **Zero LLM.** No task may set `usedLLM: true` or touch the AI reading routes. The standard report stays deterministic; the frontend's existing `result.data?.usedLLM !== false` rejection guard is unchanged.
- **Do not lower the confidence gate.** `DEFAULT_MIN_CONFIDENCE = 0.6` and `isDefinitiveEvidence` (`backend/src/modules/palmistry/observation.ts`, `engine.ts`) are untouched.
- **Promotion requires an explicit user action.** Lines are promoted only inside `generateReport()` (the Generate click), never during auto-detection itself.
- **Only `DETECTED` lines are promoted.** `UNCERTAIN`/`NOT_VISIBLE`/`NOT_SUPPORTED` pass through unchanged.
- **Confidence is forbidden on non-`AUTOMATICALLY_DETECTED` lines** (validator rule, `observation.ts:142`) — promotion MUST delete `confidence`.
- **`direction` characteristic is attached only to the `head` line**, mirroring `traceToObservation` (`frontend/src/lib/palmAnalysis/tracing.ts:111`).
- Preserved-but-commented-out code gets a note: `// Previous behavior: listed all four lines regardless of detection — kept for future use.`

## Review Focus

- **Malformed/too-short detected path** (e.g. `measureTrace` throws `TraceError`): the line must stay as an un-promoted detection and the report must still generate, not crash. → Task 1 tests.
- **A line already `USER_TRACED`/`USER_CONFIRMED`** reaching the promoter (user went through Adjust): must pass through untouched, not re-measured or downgraded. → Task 1 tests.
- **No lines detected at all** (empty or all-`UNCERTAIN`): detected-screen list and report line section render an empty/graceful state, and the existing `anyLine` gate still governs the Generate button. → Task 2 / Task 3 tests.
- **`UNCERTAIN` line with a path** (typical life/fate): shown in the list, never promoted, never interpreted. → Task 1 + Task 2 tests.
- **Promoted observation still validates**: `USER_CONFIRMED` + characteristics + path + no confidence passes `validateObservation`. → Task 1 test.

---

### Task 1: `promoteDetectedLines` helper

**Files:**
- Create: `frontend/src/lib/palmAnalysis/promoteDetected.ts`
- Test: `frontend/src/lib/palmAnalysis/promoteDetected.test.ts`

**Interfaces:**
- Consumes: `measureTrace(points, palmAspect)` from `./tracing`; types `PalmObservation["lines"]`, `LineObservation`, `LineId` from `backend/src/modules/palmistry/observation`.
- Produces: `promoteDetectedLines(lines: PalmObservation["lines"], palmAspect: number): PalmObservation["lines"]` — returns a new lines object where each `DETECTED` + `AUTOMATICALLY_DETECTED` line with a usable path becomes `{ status: "DETECTED", provenance: "USER_CONFIRMED", path, characteristics }` (no `confidence`, no `limitations`); every other line is returned unchanged.

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, it, expect } from "vitest";
import { promoteDetectedLines } from "./promoteDetected";

const path = [{ u: 0.2, v: 0.2 }, { u: 0.5, v: 0.5 }, { u: 0.8, v: 0.85 }];

describe("promoteDetectedLines", () => {
  it("promotes a DETECTED auto line to USER_CONFIRMED with characteristics and no confidence", () => {
    const out = promoteDetectedLines(
      { head: { status: "DETECTED", provenance: "AUTOMATICALLY_DETECTED", confidence: 0.4, path, limitations: ["x"] } },
      1,
    );
    expect(out.head?.provenance).toBe("USER_CONFIRMED");
    expect(out.head?.status).toBe("DETECTED");
    expect(out.head?.confidence).toBeUndefined();
    expect(out.head?.characteristics?.length).toBeDefined();
    expect(out.head?.characteristics?.shape).toBeDefined();
    expect(out.head?.characteristics?.direction).toBeDefined(); // head gets direction
    expect(out.head?.path).toEqual(path);
  });

  it("does not attach direction to non-head lines", () => {
    const out = promoteDetectedLines(
      { heart: { status: "DETECTED", provenance: "AUTOMATICALLY_DETECTED", confidence: 0.4, path } }, 1);
    expect(out.heart?.characteristics?.direction).toBeUndefined();
  });

  it("leaves UNCERTAIN lines unchanged", () => {
    const line = { status: "UNCERTAIN", provenance: "AUTOMATICALLY_DETECTED", confidence: 0.3, path } as const;
    const out = promoteDetectedLines({ life: line }, 1);
    expect(out.life).toEqual(line);
  });

  it("leaves already-confirmed/traced lines unchanged", () => {
    const line = { status: "DETECTED", provenance: "USER_TRACED", characteristics: { length: "long" }, path } as const;
    const out = promoteDetectedLines({ head: line }, 1);
    expect(out.head).toEqual(line);
  });

  it("leaves a detected line with an unmeasurable path un-promoted", () => {
    const bad = { status: "DETECTED", provenance: "AUTOMATICALLY_DETECTED", confidence: 0.4, path: [{ u: 0.5, v: 0.5 }] } as const;
    const out = promoteDetectedLines({ head: bad }, 1);
    expect(out.head).toEqual(bad); // measureTrace throws → untouched
  });

  it("produces an observation-valid shape (USER_CONFIRMED has no confidence)", () => {
    const out = promoteDetectedLines(
      { head: { status: "DETECTED", provenance: "AUTOMATICALLY_DETECTED", confidence: 0.4, path } }, 1);
    expect("confidence" in out.head!).toBe(false);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd frontend && npx vitest run src/lib/palmAnalysis/promoteDetected.test.ts`
Expected: FAIL — `promoteDetectedLines` is not defined.

- [ ] **Step 3: Implement `promoteDetectedLines`**

In `frontend/src/lib/palmAnalysis/promoteDetected.ts`. For each `[id, line]`: if `line.status === "DETECTED"` and `line.provenance === "AUTOMATICALLY_DETECTED"` and `line.path` is present, call `measureTrace(line.path, palmAspect)` inside try/catch. On success build `characteristics = { length, shape }` plus `direction` only when `id === "head"`, and return a new line `{ status: "DETECTED", provenance: "USER_CONFIRMED", path: line.path, characteristics }` (omit `confidence` and `limitations`). On throw, or for any other line, return the original line reference unchanged. Return a new top-level object (do not mutate the input).

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd frontend && npx vitest run src/lib/palmAnalysis/promoteDetected.test.ts`
Expected: PASS (all 6).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/lib/palmAnalysis/promoteDetected.ts frontend/src/lib/palmAnalysis/promoteDetected.test.ts
git commit -m "feat(palm): promote accepted auto-detected lines to definitive evidence"
```

---

### Task 2: Wire promotion into Generate + trim the detected-screen list

**Files:**
- Modify: `frontend/src/pages/PalmReading.tsx` (`generateReport()` ~L257-311; `detected` stage block ~L518-550)

**Interfaces:**
- Consumes: `promoteDetectedLines` from `@/lib/palmAnalysis/promoteDetected` (Task 1).
- Produces: no new exported symbols; behavior change only.

- [ ] **Step 1: Apply promotion in `generateReport()`**

Before `validateObservation(...)`, replace the raw `lines` passed into the observation with `promoteDetectedLines(lines, processed.photo.frame.geometry.palmWidthToLengthRatio)`. Use the promoted value for the observation's `lines` field (the component `lines` state is unchanged — promotion is local to report generation).

- [ ] **Step 2: Trim the detected-screen status list to detected/uncertain**

In the `detected` stage (~L530-537), change the `ids.map(...)` so only ids whose `lines[id]?.status` is `"DETECTED"` or `"UNCERTAIN"` render a `<li>`. Wrap the previous full-four-line `<ul>...</ul>` in a block comment with the Global-Constraints note; leave it in the file. The existing `anyLine` computation and the empty-state copy (`t("palm.standard.noAutoLines")`) are unchanged.

- [ ] **Step 3: Typecheck + full frontend test run**

Run: `cd frontend && npx tsc --noEmit && npx vitest run`
Expected: PASS, no type errors.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/PalmReading.tsx
git commit -m "feat(palm): interpret accepted detections and show only detected lines on review"
```

---

### Task 3: Trim the report line section to detected/uncertain

**Files:**
- Modify: `frontend/src/components/palm/PalmStandardReport.tsx` (lines section ~L58-86)

**Interfaces:**
- Consumes: `observation.lines`, `report.observedLines` (already in scope).
- Produces: behavior change only.

- [ ] **Step 1: Render only present detected/uncertain lines**

Replace the `PALM_LINES.map((id) => {...})` loop body guard so a line renders only when `observation.lines[id]` exists with status `"DETECTED"` or `"UNCERTAIN"`. Comment out the old full `PALM_LINES.map` version with the Global-Constraints note; keep it in the file. If no line qualifies, render the existing `t("palm.standard.noRules")`-style muted empty line is not reused here — instead show `t("palm.standard.noAutoLines", { defaultValue: "No lines were detected." })` inside the section. The overlay `paths` (L19/L31) is unchanged.

- [ ] **Step 2: Typecheck + full frontend test run**

Run: `cd frontend && npx tsc --noEmit && npx vitest run`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/palm/PalmStandardReport.tsx
git commit -m "feat(palm): report lists only detected lines"
```

---

### Task 4: End-to-end verification

**Files:**
- No source changes unless verification surfaces a defect.

- [ ] **Step 1: Backend palmistry tests still green**

Run: `cd backend && npm test` (or the palmistry node-test subset)
Expected: PASS — engine/route unchanged.

- [ ] **Step 2: Manual local-preview walkthrough**

With `NODE_ENV=development`, `PALMISTRY_LOCAL_PREVIEW=1`, on loopback: upload a palm photo, confirm facing/hand, click Generate. Verify: (a) the review list shows only detected/uncertain lines, (b) the report's line section lists only those lines, (c) the "Traditional insights" section is non-empty for a clearly-detected heart/head line, (d) the network response has `usedLLM: false`.

- [ ] **Step 3: Confirm the empty-detection path**

Upload/accept a photo where only `UNCERTAIN` lines (or none) are found: report generates, line section shows the empty state, no crash, Generate still gated by `anyLine`.

---

## Self-Review Notes

- **Spec coverage:** Part A → Tasks 2 (detected screen) + 3 (report). Part B promote-on-accept → Tasks 1 + 2. Phase-2 AI → explicitly out of scope, no task. Confidence gate / `usedLLM` untouched → Global Constraints + Task 4 checks. ✓
- **Type consistency:** `promoteDetectedLines(lines, palmAspect)` is defined in Task 1 and consumed with that exact signature in Task 2. ✓
- **Review Focus:** all five mapped to Task 1/2/3/4 tests above. ✓
- **Proportion:** one small pure helper with table-driven tests + three localized edits; plan carries the decisions (which provenance, which fields dropped, head-only direction, comment-out note) the implementer can't derive. ✓
