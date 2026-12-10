# Extracted knowledge — UNSUPPORTED OBSERVATIONS

Agent B, 2026-12-07. Catalogue of observations that extracted rules **need but the engine cannot currently
obtain**. Per directive, knowledge is extracted anyway and its rules kept **inactive** (`stage:
inactive-unsupported`, `status.observationSupported: false`). This file tells the integration/CV agents exactly
what Engine A would have to produce to activate each cluster.

What the engine *can* observe today (`observation.ts`): the four major lines **heart/head/life/fate** when
traced/confirmed, with these `LineCharacteristics`:
`length`, `shape`, `direction` (head only), `originWithLife` (head vs life), `terminationRegion` (heart finger
end), `originRegion` (fate start), `continuity`, `branching`, `sweep` (life). Plus `geometry`
(`thumbAngleDeg`, `palmWidthToLengthRatio`, `fingerLengthRatios`) and `handType` (Earth/Air/Fire/Water).
`mountsSupported` is hard-coded **false**.

---

## Required new observation fields, grouped by what they would unlock

### U1. Line colour  (unlocks several Cheiro/Heron line rules)
- needed by: `heron.life.quality.pale-broad`, Cheiro line-colour readings (Ch III p.74), heart/head colour notes.
- field idea: `LineCharacteristics.color ∈ {pale, red, yellow, dark}` — but colour is unreliable from a photo;
  likely stays unsupported. Low priority.

### U2. Origin/termination regions beyond the current enums
- head line origin region (Jupiter vs life vs Mars) — needed by Cheiro's three-origin head readings (p.87).
  Currently only `originWithLife` (joined/separated) exists for head.
- life line high origin (Jupiter) — `loth.life.origin.jupiter`.
- field idea: add `head.originRegion` and `life.originRegion` enums analogous to fate's.

### U3. Branch targets & gap/fork geometry
- needed by: head/life/fate "branch toward mount X" rules, `head.origin.very-wide` (gap width), heart fork span
  (Jupiter-only vs Jupiter-and-Saturn), fate break **overlap** sub-state, forked-base.
- field idea: `branchTarget ∈ {Jupiter,Saturn,Sun,Mercury,Moon,Mars}`, `originGap ∈ {modest,wide,very-wide}`,
  `forkSpan`, `breakOverlap: boolean`.

### U4. Secondary lines as first-class LineIds
- needed by: **all** of `sun-line.md`, `mercury-line.md`, `secondary-lines.md` (Sun, Mercury/Health, Mars/inner,
  Intuition, Via Lascivia, Girdle of Venus, Ring of Saturn, Bracelets, Marriage/relationship lines).
- field idea: extend `LineId` with `sun|mercury|...` and give them their own traced observations. Largest single
  unlock for the Western catalogue.

### U5. Special-sign detection
- needed by: Cheiro star/cross/square/island (per mount/line) and Samudrika figures (fish, conch, lotus, chakra,
  triangle, swastika, weapons, vehicles, mountain, boat, etc.).
- field idea: `signs: { type, region, clarity }[]`. Hard CV problem; figures especially so. Samudrika figures
  additionally require the **men's-right / women's-left** hand-selection convention.

### U6. Mount prominence
- needed by: **all** of `mounts.md` (both schools' mount readings).
- status: explicitly **not measurable from a 2-D photo** (`mountsSupported: false` by contract). Would need 3-D
  capture or a deliberate contract change + expert sign-off. Treat as permanently inactive under current capture.

### U7. Hand-type scheme mismatch
- needed by: `hand-shapes.md` (Cheiro's 7 types) and every `hand.cheiroType` modifier.
- issue: engine models `handType` as 4 elements (Earth/Air/Fire/Water); sources use 7 Cheiro types. Needs an
  **expert-reviewed mapping** (or a separate `cheiroType` observation) before activation.

### U8. Finger/thumb morphology beyond ratios
- needed by: `fingers-thumb.md` — thumb joint flexibility (supple/firm), will-phalanx breadth, knotty joints,
  nail shape, phalanx lengths. The engine has only `thumbAngleDeg` and `fingerLengthRatios`.
- field idea: map thumb supple/firm to a flex measurement; nail-shape and knots likely stay unsupported.
- note: finger-length-**ratio** rules (e.g. Samudrika's long-ring-finger→intelligence) could activate if Engine A
  reliably fills `fingerLengthRatios`, but the thresholds are qualitative and need expert review first.

### U9. Both-hand comparison & Samudrika hand-selection
- needed by: Cheiro's "confirmed on both hands carries more weight" guard, and Samudrika's men's-right/
  women's-left figure convention.
- field idea: allow observations for both hands and a `comparison.sameFeature` cross-field. The engine already
  separates `handedness` (which hand is in the photo) from `handDominance` (explicit input) — do **not** infer
  one from the other.

### U10. Quadrangle / inter-line spacing
- needed by: head-over-heart "narrow space" readings, the even-quadrangle balance reading.
- field idea: `quadrangleWidth ∈ {narrow,even,wide}` derived from head/heart spacing.

---

## Activation priority (recommendation to CV/integration agents)
1. **U2 + U3** — richest payoff on the *already-supported* major lines (head origin region, branch targets,
   gap/overlap) without new line detection.
2. **U4** — secondary lines; unlocks the entire Sun + secondary-line catalogue.
3. **U5** — sign detection; unlocks Western signs **and** the whole Samudrika figure catalogue (biggest Indian-
   school unlock).
4. **U7/U8** — hand-type mapping and finger/thumb morphology (need expert review regardless).
5. **U6/U10** — mount prominence and quadrangle width; lowest feasibility under 2-D capture.

Until these exist, the corresponding rules must load as `inactive-unsupported` and never contribute to a report.
