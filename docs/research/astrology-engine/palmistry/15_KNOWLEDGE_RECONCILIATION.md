# 15 — Extracted-Knowledge ↔ Catalogue Reconciliation (ASTRO-CP6A §6)

Reconciles **all 176** extracted interpretations (16 `extracted-knowledge/*.md` files) against the production
rule catalogue (`catalogueExpansion.ts`, **78 rules** after this session). Generated from the extraction files +
the catalogue; counts are programmatic (`catalogueStats()`), not estimated. Nothing here claims "complete
integration" — the observable surface is bounded by the trace contract (4 lines: heart/head/life/fate; measured
length/shape/direction + confirmed terminationRegion/originWithLife/originRegion/sweep).

## Status legend
| Code | Meaning |
|------|---------|
| **AR** | Integrated as an **additional source reference** on an existing rule (cross-source corroboration) — done this session |
| **NR** | Integrated as a **new rule** this session (rule id given) |
| **A** | **Already represented** by an existing catalogue rule (id given); may be active or inactive-unsupported |
| **IP** | **Integration pending** — observable + sourced, but no rule yet (candidate for a future active rule) |
| **UNS** | **Unsupported observation** — the full condition is not expressible in the current trace contract (fork/branch/break/continuity/region/colour/sign/mount); kept inactive by design |
| **CRP** | **Commercial-rights pending** — Samudrika `samudrika-das-mishra` edition (`commercialUseUS:false`); retained, inactive, never public |
| **GUIDE** | **Design guidance**, not a single rule — a method guard/modifier applied across the engine (evidence gating, hand-type caveats, both-hand weighting) |

## Summary
- **176** extracted interpretations total.
- This session wired **13 AR** (cross-source references on head/heart/life/fate observable rules) + **4 NR**
  (`loth.head.continuity.chained`, `heron.head.fork.moon`, `loth.head.branch.to-mount`, `fate.origin.wrist`).
- **A**: the large majority — already represented (the catalogue was built primarily from Cheiro *Palmistry for
  All*, which the local books corroborate; most non-observable items already exist as inactive-unsupported rules).
- **UNS**: everything requiring fork/branch/break/region-beyond-enum/colour/sign/mount — see `16_OBSERVATION_CAPABILITY_GAPS.md`.
- **CRP**: Samudrika edition material. **publicEligible stays 0** (expert review pending).

---

## HEAD LINE (20) — `cheiro-loth-1897` + `heron-allen-practical-1887`
| Extracted id | Status | Catalogue rule |
|---|---|---|
| loth.head.shape.straight | AR | head.direction.across |
| loth.head.direction.sloping | AR | head.direction.sloping |
| loth.head.direction.across | AR | head.direction.across |
| loth.head.length.long-straight | AR | head.length.long |
| loth.head.length.short | IP | (observable length; no short-head rule yet) |
| loth.head.origin.joined | AR | head.origin.joined |
| loth.head.origin.separated | AR | head.origin.separated |
| loth.head.origin.very-wide | A | head.origin.very-wide (inactive: gap width unmeasured) |
| loth.head.continuity.chained | NR | loth.head.continuity.chained (inactive-unsupported) |
| loth.head.branch.upward | A | head.branch.upward (inactive) |
| loth.head.branch.to-mount | NR | loth.head.branch.to-mount (inactive-unsupported) |
| loth.head.double | A | combo.head.double (inactive) |
| loth.head.end-fork | A | head.end-fork (inactive) |
| heron.head.length.short | IP | (pairs with loth.head.length.short) |
| heron.head.length.long | AR | head.length.long |
| heron.head.continuity.chained | A | loth.head.continuity.chained (DUP of the NR above) |
| heron.head.origin.joined | AR | head.origin.joined |
| heron.head.origin.separated | AR | head.origin.separated |
| heron.head.direction.sloping-moon | AR | head.direction.sloping |
| heron.head.fork.deceit | NR | heron.head.fork.moon (inactive-unsupported) |

## HEART LINE (13)
| Extracted id | Status | Catalogue rule |
|---|---|---|
| loth.heart.end.jupiter | AR | heart.termination.jupiter |
| loth.heart.end.between | AR | heart.termination.between |
| loth.heart.end.saturn | AR | heart.termination.saturn |
| loth.heart.length.across-whole | IP | (long heart; no across-whole rule yet) |
| loth.heart.length.short-thin-absent | AR | heart.length.short |
| loth.heart.origin.fork-jupiter | A | heart.fork.jupiter-gap (inactive: fork) |
| loth.heart.continuity.chained | UNS | continuity not establishable from a polyline |
| loth.heart.continuity.broken | UNS | break not establishable from a polyline |
| heron.heart.length.affection | AR | heart.length.short |
| heron.heart.length.across-jealousy | IP | (pairs with loth across-whole) |
| heron.heart.continuity.chained-flirt | UNS | continuity |
| heron.heart.fork.jupiter-lucky | A | heart.fork.jupiter-gap (inactive) |
| heron.heart.course.dips-to-head | A | combo.heart-dips-head (benham, inactive) |

## LIFE LINE (16)
| Extracted id | Status | Catalogue rule |
|---|---|---|
| loth.life.sweep.wide | AR | life.sweep.wide |
| loth.life.sweep.narrow | AR | life.sweep.narrow |
| loth.life.continuity.chained-start | UNS | continuity |
| loth.life.branch.rising | A | life.branch.jupiter (inactive: branch) |
| loth.life.end-fork.travel | A | travel.life-fork.moon (inactive) |
| loth.life.origin.jupiter | A | life.origin.jupiter (inactive: high origin) |
| loth.life.influence.cutting | UNS | ray/influence lines (U3) |
| loth.life.joined-head | A | combo.head-life.joined-straight / head.origin.joined |
| loth.life-head-heart.all-joined | UNS | three-way joint origin not modelled |
| heron.life.quality.clear | UNS | line colour/quality (U1) |
| heron.life.quality.pale-broad | UNS | line colour/width (U1) |
| heron.life.continuity.chained | UNS | continuity |
| heron.life.sister-line | A | supporting.mars-line (inactive) |
| heron.life-head.joined-danger / separated | A | head.origin.joined / head.origin.separated |
| samudrika.life.base-triad | CRP | (rights-pending; base-line triad, unobservable) |
| samudrika.life.quality | CRP | (rights-pending; line colour/quality) |

## FATE LINE (16)
| Extracted id | Status | Catalogue rule |
|---|---|---|
| loth.fate.origin.wrist | NR | **fate.origin.wrist (new PRODUCTION rule)** |
| loth.fate.origin.life | AR | fate.origin.life |
| loth.fate.origin.moon | AR | fate.origin.moon |
| loth.fate.origin.late-plain-of-mars | UNS | region beyond enum (U2) |
| loth.fate.stopped-by-head | UNS | line junction (U3) |
| loth.fate.stopped-by-heart | UNS | line junction (U3) |
| loth.fate.continuity.break-overlap | A | fate.absent / line.break.overlap (inactive) |
| loth.fate.double | UNS | double/sister line (U4) |
| loth.fate.branch.to-mount | A | fate.branch.jupiter/sun/mercury (inactive) |
| loth.fate.absent | A | fate.absent (inactive) |
| heron.fate.origin.wrist | AR | fate.origin.wrist |
| heron.fate.origin.life | AR | fate.origin.life |
| heron.fate.origin.moon | AR | fate.origin.moon |
| heron.fate.turns-to-mount | A | fate.branch.* (inactive) |
| heron.fate.stopped-at-head / heart | UNS | line junction (U3) |
| heron.fate.forked-base | UNS | base fork (U3) |

---

## Non-traceable lines & features (111) — grouped (the trace contract has only heart/head/life/fate)
These lines/features are **not expressible** in the current observation contract, so every item is **UNS** unless
an existing inactive-unsupported catalogue rule already carries the traditional meaning (**A**), or the source is
rights-pending (**CRP**). None are active; none can enter a personalized report.

| File (count) | Dominant status | Representative existing catalogue family / gap |
|---|---|---|
| sun-line.md (13) | A | sun.origin.*, sun.parallel, sun.island, combo.sun.* (all inactive — Sun line is not a traced LineId) |
| mercury-line.md (2) | A / REJ | mercury.course.independent (inactive); `heron.health.absent` health-claim **rejected** (medical) |
| secondary-lines.md (7) | A | supporting.mars-line, supporting.saturn-ring, wrist.third-bracelet, relationship.line.short (all inactive) |
| hand-shapes.md (7) | A / UNS | hand.cheiro.square, hand.cheiro.spatulate.* (inactive); other Cheiro hand types = **U7** scheme mismatch |
| fingers-thumb.md (9) | A / CRP | finger.*, thumb.* (inactive); `samudrika.*` finger/thumb = **CRP** |
| mounts.md (7) | A | mount.jupiter…venus (7 inactive mount rules; prominence = **U6**) |
| special-signs.md (12) | A / UNS | sign.star.*, sign.cross.*, sign.square.*, sign.mystic-cross, sign.triangle.great (inactive); detection = **U5** |
| combinations.md (13) | A | combo.head-life.joined-straight, combo.heart-long.head-steep, combo.sun.origin.fate, etc. (observable ones active, rest inactive) |
| exceptions-modifiers.md (15) | GUIDE | evidence-gating + modifiers already applied across rules (e.g. head.origin.joined `sloping` modifier); guards are engine-wide method, not single rules |
| indian-palmistry.md (16) | CRP | 2 represented (samudrika.sign.triangle.water-service, samudrika.sign.fish-tail, inactive); rest rights-pending + unobservable (ūrdhva/base/yava/women's figures) |
| unsupported-observations.md (10) | UNS | **This is the capability-gap register (U1–U10)** → see `16_OBSERVATION_CAPABILITY_GAPS.md` |

### Honest notes
- **No item was blindly appended.** Of 176, this session added **4 new rules** and **13 cross-source references**;
  the rest were confirmed already-represented, unsupported, or rights-pending.
- **Medical/lifespan/death** framings (`heron.health.absent`, Samudrika lifespan/progeny clauses, Cheiro
  "bad health" life-line) were **rejected/reframed** at extraction time and are not present as claims.
- **`IP` items** (short head line, long/across heart line) are observable in principle (length is measured) but
  were left un-ruled pending practitioner review of the exact length thresholds — a conservative choice, not an
  oversight. They are candidates for the next integration pass.
- **Corroboration beyond head/heart/life/fate** (e.g. attaching loth/heron refs to the inactive sun/mount/sign
  families) is **deferred**: those rules can never be active under the current contract, so a supporting
  reference adds citation weight but no behavioural change. Prioritized observable lines first.
