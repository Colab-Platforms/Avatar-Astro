# Extracted knowledge — COMBINATION RULES

Agent B, 2026-12-07. `expertReview = unreviewed`. Multi-feature readings. A combination is
`observationSupported` only if **all** its conditions use supported fields on heart/head/life/fate lines.
Combinations should carry a higher `priority` than their single-feature components and (where they overlay a
single-feature rule) `conflictsWith` it so the more specific reading wins.

---

## Supported (active) — all conditions on traced major lines

### loth.combo.head-joined-straight
- conditions: head `originWithLife = joined` + life present + head `direction = across` + head `shape = straight`
- interpretation: sensitivity (shared origin) coupled with practical resolve when standing on a principle.
- EN: "A Head Line joined at the start yet straight across is read as sensitivity paired with firm, practical resolve."
- HI: "आरंभ में जुड़ी किंतु आर-पार सीधी मस्तिष्क रेखा संवेदनशीलता के साथ दृढ़, व्यावहारिक संकल्प की सूचक है।"
- source: Cheiro, *Language of the Hand*, Ch VII, p.88. school: western-classical
- priority: high; conflictsWith: loth.head.origin.joined · observationSupported: **active**

### loth.combo.head-over-heart.rules
- conditions: head `length = long` + the space between head and heart very narrow (head high on hand)
- interpretation: the head governs the heart — a cooler, more reason-led temperament in affairs of feeling.
- EN: "A Head Line running high and close above the Heart Line is read as reason governing the affections."
- HI: "हृदय रेखा के ऊपर सटकर ऊँची चलती मस्तिष्क रेखा स्नेह पर तर्क के शासन की सूचक है।"
- source: Cheiro, Ch VII, p.89 and Ch X, p.99–100. school: western-classical
- note: "narrow space" is not a contract field → treat as **inactive-unsupported** until a quadrangle-width field exists.

### loth.combo.fate-from-life.self-made
- conditions: fate `originRegion = life` + life present
- interpretation: a career shaped by personal merit, rooted in one's own vitality/effort.
- EN: "A Fate Line rising from the Life Line is read as a self-made career grounded in personal effort."
- HI: "जीवन रेखा से उठती भाग्य रेखा निजी प्रयास पर आधारित स्वनिर्मित कार्यजीवन की सूचक है।"
- source: Cheiro, Ch XI, p.103. school: western-classical · observationSupported: **active**

### heron.combo.three-lines-joined
- conditions: life + head + heart all joined at origin (future `palm.triJoined`)
- interpretation: reframed — acting without weighing consequences (see life-line.md). Both Western sources agree this is an unfavourable, impulsive configuration.
- EN: "Life, Head and Heart sharing one origin is read as impulsive action without weighing consequences."
- HI: "जीवन, मस्तिष्क और हृदय का एक ही आरंभ परिणाम तौले बिना आवेगी कार्य का सूचक है।"
- source: Cheiro Ch V p.80–81; Heron-Allen Part IV p.110. school: western-classical
- observationSupported: **inactive-unsupported** (three-way origin not modelled)

---

## Inactive-unsupported — require secondary lines, signs, mounts or future fields

### loth.combo.heart-long.head-steep
- conditions: heart extremely long (across hand) + head very steeply sloping to the Moon
- interpretation: strong feeling intensified by imagination; a prompt to separate feeling from assumption.
- EN: "A very long Heart Line with a steeply sloping Head Line is read as strong feeling heightened by imagination."
- HI: "बहुत लंबी हृदय रेखा और तीव्र झुकी मस्तिष्क रेखा कल्पना से तीव्र हुई भावना की सूचक है।"
- source: Cheiro, Ch X, p.99 + Ch VII, p.88. school: western-classical · inactive-unsupported (slope degree)

### loth.combo.sun-from-fate
- conditions: sun line rising from the fate line + fate present
- interpretation: added recognition in one's chosen occupation. (See sun-line.md.)
- source: Cheiro, Ch XII, p.107. school: western-classical · inactive-unsupported (sun line secondary)

### loth.combo.fate-joins-heart-to-jupiter
- conditions: fate line joins the heart line and both rise to Jupiter
- interpretation: ambition fulfilled through the affections.
- source: Cheiro, Ch XI, p.104. school: western-classical · inactive-unsupported

### loth.combo.life-branch-to-sun-or-mercury
- conditions: a rising branch from the life line reaching the Sun or Mercury region
- interpretation: distinction (Sun) or success in business/science (Mercury), per hand type.
- source: Cheiro, Ch V, p.81–82. school: western-classical · inactive-unsupported (mount-targeted branch)

### heron.combo.fate-forked-base.ambition-love
- conditions: fate line forked at the base
- interpretation: a life balancing ambition and love; both succeed if the line runs well up to Saturn.
- source: Heron-Allen, Part IV, p.117. school: western-classical · inactive-unsupported

### heron.combo.mount-keynote
- conditions: whichever mount is **highest** + a supporting well-formed mount
- interpretation: the highest mount sets the character keynote; a second well-formed mount modifies it.
- source: Heron-Allen, Part IV, p.92. school: western-classical · inactive-unsupported (mounts)

### loth.combo.hand-type-weights-vertical-lines
- conditions: fate/sun line + Cheiro hand type
- interpretation: a strong Fate/Sun line is worth far more on a Square/Spatulate hand than a Conic/Psychic one.
- source: Cheiro, Ch XI p.102; Ch XII p.106. school: western-classical · inactive-unsupported (hand type)

---

## Indian-samudrika combinations

### samudrika.combo.inward-figures
- conditions: an auspicious figure (fish/conch/lotus/makara) + facing **inward** on the palm
- interpretation: the figure "gives results always"; outward-facing → results only in later life.
- EN: "An auspicious palm figure facing inward is read as fruitful throughout life; facing outward, in later life."
- HI: "अंदर की ओर मुख किए शुभ चिह्न आजीवन फलदायी, बाहर की ओर मुख किए उत्तरार्ध में फलदायी माने जाते हैं।"
- source: Samudrika, v.170, p.37–38. school: indian-samudrika · inactive-unsupported

### samudrika.combo.clear-vs-broken-figures
- conditions: auspicious figure + clear/complete (vs broken/cracked)
- interpretation: only clear, complete figures give their result; broken ones give none.
- source: Samudrika, v.172, p.38. school: indian-samudrika · inactive-unsupported
- → this is both a combination gate and an exception (see exceptions-modifiers.md).

## Cross-school note
No combination merges Western and Samudrika features. Where a Western combination overlays a single-feature rule
on the same line, the integration agent should set `conflictsWith` so the combination wins (as the shipped
catalogue already does for `combo.head-life.joined-straight`).
