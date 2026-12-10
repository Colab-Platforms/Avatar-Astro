# Extracted knowledge — EXCEPTIONS & MODIFIERS

Agent B, 2026-12-07. `expertReview = unreviewed`. Cross-cutting rules that **qualify** other interpretations
rather than stand alone. Map these to `Rule.exceptions[]` / `Rule.modifiers[]` during integration.

---

## Western-classical — global interpretive guards (Cheiro)

### guard.no-single-sign-decisive
- rule: No single "evil" mark is decisive; it only shows a *tendency*. It must be repeated/confirmed on other
  lines, and **both hands** consulted, before any firm reading.
- source: Cheiro, *Language of the Hand*, Ch III, p.73. school: western-classical
- integration: apply as a minimum-confidence / corroboration gate across all negative single-feature rules.

### guard.line-modified-by-hand-type
- rule: Every line is modified by the hand type; a feature **contrary** to the type's nature is more significant
  than one in keeping with it (e.g. a sloping Head Line means more on a Square hand than on a Conic one).
- source: Cheiro, Ch I p.70; Ch VIII p.91. school: western-classical
- integration: modifier keyed on `hand.cheiroType` (inactive until hand-type observable).

### guard.both-hands-comparison
- rule: A feature confirmed on **both** hands carries more interpretive weight; left/right differences matter,
  but are **not** used to infer dominance (the engine takes dominance as an explicit input).
- source: Cheiro, Ch IV, pp. 77–78. school: western-classical
- integration: a `comparison.sameFeature = both-hands` modifier (inactive — needs both-hand observations).

### guard.warning-not-fate
- rule: Predicted difficulties are warnings a person may act on, not fixed outcomes.
- source: Cheiro, Ch III, p.73. school: western-classical
- integration: reinforces the house rule against guaranteed-future phrasing in all templates.

---

## Modifiers attached to specific rules

### mod.head.joined + sloping → artistic sensitivity
- when: head `originWithLife = joined` AND head `direction = sloping`
- note: the downward slope adds a theme of artistic sensitivity to the cautious joined-origin reading.
- source: Cheiro, Ch VII, p.88. supported (both fields active). (Mirrors shipped `head.origin.joined` modifier.)

### mod.head.straight-then-sloping → balanced mind
- when: head straight in the first half, then sloping
- note: a balance of practical and imaginative — a level-headed way even with imaginative material.
- source: Cheiro, Ch VII, p.88. partially supported (needs a two-segment shape, not in contract) → inactive.

### mod.fate.break-overlap → softened
- when: fate `continuity = broken` AND the segments overlap
- note: an overlap turns a "loss/change" break into a deliberate, often favourable change of direction.
- source: Cheiro, Ch XI, pp.104–105. supported (continuity) but overlap sub-state → inactive until modelled.

### mod.heart.fork-wide → erratic
- when: heart fork so wide that one branch rests on Jupiter and the other on Saturn
- note: converts the favourable narrow Jupiter fork into an uncertain, erratic temperament in affection.
- source: Cheiro, Ch X, p.100. partially supported (branching yes; branch-span no) → inactive.

### mod.heart.soft-hand → sensual reading
- when: short/absent heart line AND a soft hand
- note: on a soft hand the "reserved affection" reading shifts toward sensuality (context, not a separate claim).
- source: Cheiro, Ch X, pp.100–101. inactive (hand consistency not observed).

### mod.life.soft-hand-sloping-head → restlessness unfulfilled
- when: life line forks to the Moon AND soft hand AND sloping head line
- note: the travel/restlessness theme is read as craving-without-action on a soft, indolent hand.
- source: Cheiro, Ch V, p.80. inactive.

---

## Western-classical — Heron-Allen guards

### heron.guard.mount-development
- rule: the **highest** mount gives the keynote; a hollow where a mount should be gives the **opposite** of its
  qualities; all-equal mounts = balanced mind; no mounts = dull/negative.
- source: Heron-Allen, Part IV, p.92. school: western-classical · inactive (mounts).

### heron.guard.sister-line-strengthens
- rule: a sister line following any principal line always strengthens/supports it (and can "mend" a broken one).
- source: Heron-Allen, Part IV, pp. 98, 109. school: western-classical · inactive (sister line).

---

## Indian-samudrika exceptions

### samudrika.exc.figures-must-be-clear
- rule: auspicious palm figures give **no result** if broken, cracked or unclear — only clear, complete,
  unbroken figures count (and deep/unbroken/soft lines are the "best" grade).
- source: Samudrika, v.172 (p.38) and vv.139–142 (pp.31–32). school: indian-samudrika · inactive.

### samudrika.exc.hand-selection
- rule: **men's right hand, women's left hand** is read for the fish-shaped (and allied) palm figures.
- source: Samudrika, v.136, printed p.29. school: indian-samudrika
- integration: this is a *hand-selection* convention, distinct from the Western both-hands guard; keep both,
  tagged by school, and do not conflate with the engine's `handedness` vs `handDominance` fields.

### samudrika.exc.excluded-clauses
- rule: verses carrying lifespan (100-year), death-timing, spouse/sibling/child **counts**, and caste-rank
  outcomes are excluded wholesale; only the character/fortune *theme* (if any) is retained.
- source: Samudrika, vv.147–149, 165, 167–169, 181. school: indian-samudrika.
