# 16 — Observation-Capability Gap Analysis & Unlock Plan (ASTRO-CP6A §7)

> **REVISION (ASTRO-CP6-AUTO, 2026-12-07) — automatic CV is now the lead priority, not user tracing.**
> Path **D** (automatic computer vision) has been **executed on real photographs**, not just researched — see
> `17_CP6_AUTO_DETECTION_RESULTS.md` and `frontend/src/lib/palmAnalysis/creaseDetector.ts`. Classical CV now
> **reliably locates the Heart and Head lines** following actual creases; Life is partial; Fate is unreliable.
> The roadmap below is reordered accordingly:
>
> 1. **D-now — automatic Heart/Head detection (DONE, feasibility):** shipped behind the local preview gate as the
>    default customer step; mandatory tracing removed. Life/Fate stay provisional (UNCERTAIN), never auto-DETECTED.
> 2. **D-next — improve Life/Fate separation + calibrated confidence:** needs the consented reference-annotated
>    dataset (§13 C) to tune the corridor tracer or train a small in-house model via the pluggable detector seam.
> 3. **C (user-assisted tracing) is demoted to an OPTIONAL correction tool**, not the customer journey. The U1–U10
>    tracing-based unlocks below remain valid as *internal annotation / correction* mechanisms and as the
>    bootstrap for building the consented dataset — they are no longer the primary path to the customer product.
>
> The original (tracing-first) analysis is preserved unchanged below for reference.
---


Why each of the **64 inactive-unsupported** rules cannot execute today, grouped by the missing observation
capability, with a prioritized, **proposal-only** plan. The intended final customer experience remains
**automatic-first**; user-assisted tracing is the working path now. **Do not start a major observation-engine
redesign without approval** — this is a map, not a mandate.

## Current observable surface (the baseline)
The trace contract exposes **4 line IDs** (heart, head, life, fate). For each the engine can establish:
`length` · `shape` (straight/wavy/curved) · `direction` (head only) via **measurement**, and
`terminationRegion` (heart) · `originWithLife` (head) · `originRegion` (fate) · `sweep` (life) via **explicit
user confirmation**. Plus hand geometry from MediaPipe: `handType` (Earth/Air/Fire/Water), `thumbAngleDeg`,
`palmWidthToLengthRatio`, `fingerLengthRatios`. **Everything else is inactive.**

A continuous user-drawn polyline **cannot** establish: a break, a chain, a fork, a branch target, a line
intersection, a sign, a mount's fullness, or a line's colour. Inferring those from a polyline would fabricate
observations — hence they stay inactive.

## Gap groups (= Agent B's U1–U10 register, cross-referenced to blocked rule families)
| Gap | What's missing | Blocked rule families (examples) | Unlock path |
|---|---|---|---|
| **U1** Line colour / width / depth | no colour or thickness channel | heron.life.quality.*, thin-heart, samudrika line-grade | **D** (CV); weakly **C** |
| **U2** Origin/termination regions beyond the enums | richer region taxonomy | fate late-plain-of-Mars, head origin-gap width | **B** + **C** |
| **U3** Branch / fork / break / intersection geometry | single polyline can't express them | head fork/branch/double, heart fork, life branch/influence-cut, fate branch/stopped-by/double/forked-base | **C** (multi-stroke) or **D** |
| **U4** Secondary lines as first-class LineIds | only 4 lines traceable | **all Sun (13), Mercury (2), marriage/relationship, inner-Mars, girdle, bracelets** | **C** (new LineIds) |
| **U5** Special-sign detection | no sign primitive | sign.star.*, cross, square, island, mystic-cross, great-triangle | **C** (tap-to-mark) or **D** |
| **U6** Mount prominence | no mount fullness measure | all 7 mount.* rules + mount-combos | **A/B** (rough) · **C** (user) · **D** |
| **U7** Hand-type scheme mismatch | Cheiro's 7 types ≠ our 4 elements | hand.cheiro.*, every `requires cheiroType` rule (e.g. head.length.long) | **B** (mapping) |
| **U8** Finger/thumb morphology beyond ratios | knots, nail shape, thumb flex | finger.joints.knotty, thumb.flexibility.*, nails | **C** (confirm) or **D** |
| **U9** Both-hand comparison + Samudrika hand-selection | single-hand capture only | comparison.both-hands, samudrika hand-selection | **C** (capture both) |
| **U10** Quadrangle / inter-line spacing | no cross-line spacing metric | combo.quadrangle.even, mystic-cross region | **B** (from head+heart traces) |

Unlock-path key — **A** existing MediaPipe landmarks/geometry · **B** improved deterministic TypeScript
measurement · **C** explicit user-assisted observation/tracing · **D** future validated automatic CV.

## Prioritization — most meaningful knowledge unlocked per unit of effort, without inventing observations
1. **U4 — add Sun & Mercury (and marriage) as traceable LineIds [C, low risk, HIGH yield].** Same tracing UX,
   same `measureTrace`. Immediately makes the Sun-line family (origin → recognition themes) and Mercury line
   observable. Biggest active-rule gain for the least new machinery. ~15 rules become candidates.
2. **U10 — quadrangle / head–heart spacing [B, low effort].** Computable from the head + heart traces already
   captured (even-spacing metric). Unlocks `combo.quadrangle.even` and the mystic-cross quadrangle region. Pure
   deterministic math, no new UX.
3. **U7 — map handType → Cheiro type [B, low effort, unlocks gated rules].** A documented mapping
   (square↔Earth, spatulate↔Fire, conic↔Water, philosophic/psychic↔Air, with caveats) would satisfy the
   `cheiroType` future-condition on several already-sourced rules (head.length.long, mount-combos). Needs
   practitioner sign-off on the mapping before activation.
4. **U3 — multi-stroke tracing for forks/branches [C, medium effort, HIGH yield].** Let the user trace a line
   AND mark a branch/fork as a distinct stroke with a declared target region. Unlocks the large fork/branch
   family across head/heart/life/fate. More UX design; do not infer — require the user to draw the branch.
5. **U6 — user-rated mount fullness [C, medium].** A simple per-mount "flat / normal / full" confirmation
   unlocks all 7 mount rules. Explicit user observation, never inferred from landmarks alone.
6. **U5 / U8 / U1 — signs, finger-thumb morphology, colour [C then D, lower priority].** Signs via tap-to-mark;
   morphology via explicit confirmation; colour needs validated CV. Subjective or CV-dependent → later.
7. **U9 — both-hand capture [C].** A second capture pass; unlocks comparison weighting. Later.

## Guardrails for any unlock work (carry forward)
- **Never infer an unobservable feature from a polyline.** Each unlock must be either a genuine measurement, an
  explicit user-confirmed fact, or validated CV — mirroring the existing `confirmed` vs `measured` split in
  `tracing.ts` (confirmed facts are additive and never overwrite measurements).
- **Keep rules inactive until their FULL condition is satisfiable**, then flip `observationSupported` + stage
  via the normal status flags; `validateCatalogue()` must stay `[]`.
- **Practitioner review before public.** publicEligible stays 0 regardless of capability unlocks until expert
  sign-off; capability work changes internal eligibility, not public.
- Automatic detection (U3/U5/U6/U1 via path **D**) stays **blocked** until a commercially-clear, consented
  model exists (`13_DETECTION_INVESTIGATION.md`). Tracing/user-confirmation (path **C**) is the near-term route.
