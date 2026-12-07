# Palmistry Extraction Tracker (chapter-level)

Agent B. Updated 2026-12-07. Status legend: **done** = interpretations extracted with exact refs ·
**partial** = some extracted, more remains · **todo** = not yet processed · **unreadable** = scan/OCR
blocked · **excluded** = deliberately out of scope (medical / lifespan / death / guaranteed-future, per directive §16).

`obsSupported?` column: which extracted observations the current engine (Engine A + `observation.ts`) can
actually obtain. Supported = heart/head/life/fate lines traced by the user with the enumerated
`LineCharacteristics` (length, shape, direction[head], originWithLife[head], terminationRegion[heart],
originRegion[fate], continuity, branching, sweep[life]). Everything else (mounts, special signs, secondary
lines, hand shapes, fingers/thumb, Samudrika figures) = **not supported → rules stay inactive-unsupported**.

All rows: `sourceVerified = yes` (passage actually read) unless noted. `expertReview = unreviewed` for every row.

---

## Source 1 — Cheiro, *Language of the Hand* (`cheiro-loth-1897`, western-classical). PD-US.
PDF text layer read via pdftotext; plates not visually inspected.

| Chapter (Part II — Cheiromancy) | Pages | Status | Concepts | #interp | #excep | #combo | Unsupported-obs needs | obsSupported? |
|---|---|---|---|---|---|---|---|---|
| I. A Few Remarks on Reading the Hand | 69–71 | done (no rules) | method; every line modified by hand type | 0 | – | – | – | – |
| II. The Lines of the Hand | 72–73 | done (no rules) | 7 major + 7 minor lines named; head divides mind/matter hemispheres | 0 | – | – | – | – |
| III. In Relation to the Lines | 74–76 | done | line color; forks; tassels; ascending/descending branches; chained; breaks; wavy; capillary; sister line | 7 | 1 | 2 | line color, sister/capillary lines (not in contract) | partial (continuity/branching yes; color no) |
| IV. Right and Left Hands | 77–78 | done | compare both hands; repeated feature weighed more | 1 | – | 1 | both-hand comparison field | no |
| V. The Line of Life | 79–83 | done | sweep near/far from Venus; chained; joined/sep from head; influence/ray lines; island; square | 6 | 2 | 3 | origin region, island, ray lines, square | partial (sweep, continuity yes) |
| VI. The Line of Mars (inner life line) | 85–86 | done | inner vital line reinforcing life | 1 | – | 1 | mars/inner line detection | no |
| VII. The Line of Head | 87–90 | done | 3 origins; straight/sloping; long/short; branches to mounts; double; island; high/low vs heart | 10 | 2 | 3 | origin region (Jupiter/Mars), branch targets, island | partial (length, shape, direction, originWithLife yes) |
| VIII. Head Line vs the Seven Types | 91–94 | done | head line meaning by hand shape (square/spatulate/philosophic/conic/psychic) | 5 | – | 5 | hand cheiro-type | no |
| IX. Insanity / murderous propensities by Head Line | 95–97 | **excluded** | medical/criminal/violence predictions | 0 | – | – | – | – |
| X. The Line of Heart | 97–101 | done | 3 origins (Jupiter/between/Saturn); across whole hand; high/low; forks; chained; thin/absent; branches | 10 | 1 | 3 | origin region (heart), fretting lines | partial (length, terminationRegion*, branching yes) |
| XI. The Line of Fate | 102–105 | done | 5 origins; course to Saturn/other mounts; stopped by head/heart; break w/ overlap; double; square/island | 9 | 2 | 4 | origin region (wrist/life/moon/head/heart), branch targets | partial (originRegion, continuity, branching yes) |
| XII. The Line of Sun | 106–108 | done | 5 origins; w/ sloping head; many lines; star; square; island; absence | 7 | 1 | 2 | sun line detection (secondary) | no |
| XIII. Line of Health / Hepatica | 109–110 | **excluded (mostly)** | medical/disease claims; Mercury-region line | 0 | – | – | Mercury line | no |
| XIV. Via Lasciva & Line of Intuition | 111 | partial | intuition line = sensitive/impressionable (keep); via lasciva (exclude health/excess) | 1 | – | – | intuition line | no |
| XV. Girdle of Venus, Ring of Saturn, Bracelets | 112–113 | done | girdle=highly-strung/sensitive; Saturn ring=lack of continuity; 3rd bracelet/health | 3 | 1 | 1 | these secondary marks | no |
| XVI. The Line of Marriage | 114–118 | done | long vs short lines (marriage vs deep affection); position=age; curves; island; fork=separation | 5 | 1 | 2 | marriage/relationship lines | no |
| XVII. Children | 119–120 | **excluded** | progeny counting / guaranteed-future | 0 | – | – | – | – |
| XVIII. The Star | 121–124 | done | star meaning by mount (Jupiter/Saturn/Sun/Mercury/Mars/Luna/Venus/fingers) | 8 | 1 | – | star sign + mount region | no |
| XIX–XXVI. Cross, Square, Spot, Island, Grille, Triangle, Quadrangle, Travel | 125–142 | **todo/partial** | signs & composite figures | 0 | – | – | signs, triangle, quadrangle | no |
| Part I — hand shapes, thumb, fingers, nails, mounts (Chs II–XV) | 32–66 | **todo** | bodies not read (only contents + Part II Ch VIII cross-refs); do NOT fabricate | 0 | – | – | hand type, thumb, fingers, mounts | no |

## Source 2 — Heron-Allen, *Practical Cheirosophy* (`heron-allen-1885`, western-classical). PD-US. OCR degraded.

| Chapter (Part IV — Cheiromancy or Palmistry) | Pages | Status | Concepts | #interp | #excep | #combo | Unsupported-obs needs | obsSupported? |
|---|---|---|---|---|---|---|---|---|
| Mounts intro + general line rules | 92–98 | done | planets ≠ astrology; mount development; pale lines; sister line; tassel; branches | 4 | – | 1 | mount prominence (never 2-D measurable) | no |
| Mount of Jupiter | 98–99 | done | ambition/honor/religion; excess=tyranny; absence; cross=marriage; star | 3 | 1 | – | mount | no |
| Mount of Saturn | 99–100 | done | caution/prudence/solitude/occult; excess=melancholy; displaced→Jupiter | 2 | 1 | – | mount | no |
| Mount of Sun (Apollo) | 100–103 | done | love of art/success; excess=vanity; absence=dull | 2 | – | – | mount | no |
| Mount of Mercury | 103 | done | science/eloquence/commerce; excess=deceit; lines=children/liaisons | 2 | 1 | – | mount | no |
| Mount of Mars + Plain of Mars | 103–104 | done | mount=resistance/defense; plain=aggression | 2 | 1 | – | mount | no |
| Mount of the Moon | 104–105 | done | imagination/poesy/mysticism/voyaging; excess=irritability | 2 | – | – | mount | no |
| Mount of Venus | 105–106 | done | love/grace/benevolence/melody; excess=license; absence=coldness | 2 | – | – | mount | no |
| Line of Life | 106–110 | done | long/clear vs pale/broad; chained; sister line; joined/sep from head; island | 4 | 1 | 2 | island, color | partial (continuity, originWithLife yes) |
| Line of Head | 110–114 | done | pale/broad; short; chained; long; joined vs separated; declining to Moon; forked | 6 | 2 | 2 | — (several supported) | partial (length, originWithLife, branching, direction yes) |
| Line of Heart | 114–115 | done | length→affection; across=jealousy; chained=flirt; forked to Jupiter; turning down | 5 | 1 | 1 | color, spots | partial (length, branching yes) |
| Line of Saturn / Fortune (Fate) | 115–117 | done | origins wrist/life/moon; turns to other mounts; stopped by head/heart; forked base | 5 | 1 | 2 | origin region (supported), mount targets | partial (originRegion, continuity yes) |
| Line of Apollo / Brilliancy (Sun) | 117–119 | done | present=glory/art; absent=failure; broken=jack-of-all-trades; trident; divided | 4 | 1 | – | sun line (secondary) | no |
| Line of Liver / Health | 119+ | **excluded (mostly)** | medical; absence=good | 0 | – | – | health line | no |
| Parts I–III (superstitions, physiology, hand shapes) | 1–91 | todo (historical) | not extracted for interpretations | 0 | – | – | – | – |

## Source 3 — *Samudrika Shastra* (`samudrika-das-mishra`, indian-samudrika). Rights-pending. Devanagari OCR.
Hand chapter = verses 134–182, printed pp. 29–40. Hand-selection rule: men's **right**, women's **left** hand (v.136).

| Section (verses) | Printed pp. | Status | Concepts | #interp | #excep | #combo | Unsupported-obs needs | obsSupported? |
|---|---|---|---|---|---|---|---|---|
| Palm color (v.134) | 29 | done | red=wealth; yellow/white-black/blue = negative (sensitive → reframed/partly excluded) | 2 | – | – | palm color | no |
| General palm-line quality (v.135, 139–142) | 29–32 | done | deep/unbroken/soft/red-lotus-petal=best; branched/broken/rough/discolored=inauspicious; color→temperament | 6 | 2 | – | overall line quality, color | no |
| Lineage/wealth/life lines from palm base (v.143–146, 150–156) | 32–35 | done | 3 base lines (gotra/dravya/ayu); line to index/middle/ring/little finger → rank/wealth | 8 | 2 | 2 | ridge lines to specific fingers | no |
| Barley-garland (yava-mālā) at wrist (v.157–162) | 35–36 | done | triple/double/single garland → wealth/minister tiers; crow's-foot on wealth line | 5 | 1 | – | wrist garland figure | no |
| Dharma / vocation vertical lines (v.163–164, 177) | 36, 39 | done | life-line to finger bases=dharma; triangle→public waterworks; plough→farmer | 3 | – | 1 | vertical line reach, triangle | no |
| Auspicious palm figures (v.170–181) | 37–40 | done | fish/makara/conch/lotus/Shrivatsa/chakra/vajra/mountain/vehicles/weapons/kalasha/swastika/flag | 12 | 1 | – | palm figure/sign detection | no |
| Thumb/finger barley & relations (v.35–44, 182) | 7–12, 40 | partial | finger length relations, nail quality, yava on thumb (much is foot-lakshana) | 3 | – | – | finger/thumb/nail features | no |
| Women's-hand figures (fish/swastika) | ~123 | partial | fish on woman's hand=fortunate; swastika=wealthy | 2 | – | – | palm figure | no |
| Gender/caste-conditioned & progeny/spouse-count verses (v.147–149, 165, 167–169) | 33–37 | **excluded/reframed** | lifespan (100-yr), death timing, spouse/child counts, caste rank | 0 | – | – | – | – |

---

## Prioritized remaining work (for the catalogue-integration agent)
1. **P0 done** — heart/head/life/fate for both Western sources + Samudrika palm-line quality are extracted. These are ready to convert.
2. **Cheiro *Language of the Hand* Part I bodies** (hand shapes, thumb, fingers, nails, mounts, Chs II–XV) — text layer is clean; not yet read. Highest-value remaining Western P1/P2.
3. **Cheiro Chs XIX–XXVI** (cross, square, island, grille, triangle, quadrangle, travel) — signs & composite figures; text clean, not yet read.
4. **Samudrika** — finger/thumb/nail body verses and the women's-hand chapter deserve a fuller pass; OCR is slower going.
5. **Metadata fix** — reconcile `heron-allen-1885` (title/year) with the local *Practical Cheirosophy* 1887 before any rule cites it.
6. **Plates/figures** — none were visually inspected (no PDF renderer). If figure-level precision is needed, install poppler image tools or obtain clean plate scans.
