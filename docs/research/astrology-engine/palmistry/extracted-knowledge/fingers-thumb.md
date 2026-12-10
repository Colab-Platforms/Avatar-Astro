# Extracted knowledge — FINGERS & THUMB

Agent B, 2026-12-07. `expertReview = unreviewed`. The `observation.ts` contract exposes only
`geometry.thumbAngleDeg` and `geometry.fingerLengthRatios` (numeric, Engine-A supplied) — it does **not**
expose joint flexibility, knots, phalanx length, or nail shape. So all rules here are **inactive-unsupported**
unless/until mapped to those geometry fields with expert review. Finger-length ratio rules *could* become
active if Engine A supplies `fingerLengthRatios`, but the thresholds below are qualitative and unreviewed.

---

## Western-classical — Heron-Allen, *Practical Cheirosophy*, Part II/IV

### heron.thumb.size
- condition: thumb large/long vs small/short (future `thumb.size`)
- interpretation: a large/long thumb → strength of character and individuality; a small/short thumb → the reverse.
- EN: "A large thumb is read as strength of character and individuality; a small thumb, the reverse."
- HI: "बड़ा अंगूठा दृढ़ चरित्र और वैयक्तिकता का सूचक है; छोटा अंगूठा इसके विपरीत।"
- source: Heron-Allen, *Practical Cheirosophy*, Part II, pp. 59–60. school: western-classical · inactive-unsupported

### heron.thumb.upper-joint.back
- condition: upper (nail) joint of the thumb turns back / is supple (future `thumb.nailJointFlexibility = supple`)
- interpretation: extravagance, love of luxury, and generosity carried to an extreme.
- EN: "A thumb whose top joint bends far back is read as extravagance, love of luxury and extreme generosity."
- HI: "जिसका ऊपरी जोड़ पीछे की ओर मुड़ता है ऐसा अंगूठा अपव्यय, विलासिता-प्रेम और अति-उदारता का सूचक है।"
- source: Heron-Allen, Part II, p. 59. school: western-classical · inactive-unsupported
- note: `observation.ts` carries no thumb-flexibility field (angle only); keep inactive. The shipped
  `cheiro-pfa-1916` catalogue models supple/firm via a future field — align ids if reconciling.

### heron.thumb.will-phalanx.broad
- condition: phalanx of will short but broad (future `thumb.willPhalanx = broad`)
- interpretation: obstinacy; in excess, passion and furious impulse (the source's "brutality/tyranny" is softened).
- EN: "A short, broad will-phalanx of the thumb is read as obstinacy, and in excess, impulsive temper."
- HI: "अंगूठे का छोटा-चौड़ा संकल्प-पर्व हठ का, और अधिकता में आवेगी स्वभाव का सूचक है।"
- source: Heron-Allen, Part II, pp. 59 (with harsher language omitted). school: western-classical · inactive-unsupported

### heron.nails.short-broad
- condition: short, broad nails (future `nail.shape = short-broad`)
- interpretation: a critical, combative, controlling bent; positively, quickness of intellect and (in a good hand) sarcasm/irony.
- EN: "Short, broad nails are read as a critical, combative streak — and, positively, quickness of intellect."
- HI: "छोटे, चौड़े नाखून आलोचनात्मक, तर्कशील स्वभाव के सूचक हैं — और सकारात्मक रूप में तीव्र बुद्धि के।"
- source: Heron-Allen, Part IV-adjacent nails passage, pp. 61–62. school: western-classical · inactive-unsupported

### heron.nails.long-fine
- condition: long/fine-shaped nails (future `nail.shape = long-fine`)
- interpretation: the finer the nail shape, the finer/more delicate the mind. (The source's "long curved = cruelty" is noted but not asserted.)
- EN: "Finely shaped nails are read as a finer, more delicate cast of mind."
- HI: "सुंदर आकार के नाखून अधिक सूक्ष्म, कोमल मनोवृत्ति के सूचक माने जाते हैं।"
- source: Heron-Allen, p. 62. school: western-classical · inactive-unsupported

---

## Western-classical — Cheiro, *Language of the Hand*, Part I (thumb/fingers/nails, Chs ~XI–XIII)
**Not extracted** — the Part I bodies were not read (only the CONTENTS). Chapter titles present: the
supple-jointed vs firm-jointed thumb; the second phalange; joints of the fingers (smooth vs knotty); length of
fingers relative to one another; the nails (long vs short, disposition). Marked `todo` in the tracker. The
already-shipped `cheiro-pfa-1916` catalogue has thumb/finger rules from the *other* Cheiro book; do not blindly
reuse their section refs here.

---

## Indian-samudrika — Samudrika (finger / nail verses)

### samudrika.finger.lotus-petal
- condition: fingers smooth, round, soft, close-set, straight like lotus petals (future `samudrika.fingers = lotus-like`)
- interpretation: wealth and eminence ("holds/numbers elephants" — a Sanskrit idiom for great riches).
- EN: "Fingers smooth, soft and shapely like lotus petals are read as a sign of great wealth."
- HI: "कमल की पंखुड़ियों जैसी चिकनी, कोमल, सुगठित अंगुलियाँ महान धन-संपदा की सूचक मानी जाती हैं।"
- source: Samudrika, v. 36, printed pp. 8–9. school: indian-samudrika · inactive-unsupported

### samudrika.finger.length-relations
- condition: relative finger lengths (future `samudrika.fingerRelations`)
- interpretation (reframed to character, dropping the verses' marriage/longevity/death clauses):
  a ring finger (anāmikā) longer than the middle → an intelligent, discerning person; a long little finger
  (kaniṣṭhikā) → a "golden vessel", i.e. prosperous.
- EN: "A ring finger longer than the middle is read as intelligence; a long little finger, as prosperity."
- HI: "मध्यमा से लंबी अनामिका बुद्धिमत्ता की, और लंबी कनिष्ठिका समृद्धि की सूचक है।"
- source: Samudrika, vv. 40–41, printed p. 10. school: indian-samudrika · inactive-unsupported
- excluded: the same verses' "else perpetually wife-separated / adulterous" and foot-finger death clauses are dropped.

### samudrika.thumb.barley-mark
- condition: a barley-grain (yava) mark on the phalanges of the thumb (future `samudrika.thumb.yava = true`)
- interpretation: fame from one's deeds and material good fortune (horses = wealth idiom).
- EN: "A barley mark on the thumb phalanges is read as fame from one's deeds and good fortune."
- HI: "अंगूठे के पोरों पर जौ का चिह्न कर्मों से यश और सौभाग्य का सूचक है।"
- source: Samudrika, v. 182, printed p. 40. school: indian-samudrika · inactive-unsupported

### samudrika.thumb.shape
- condition: thumb round, raised like a serpent's hood, fleshy (future `samudrika.thumb.shape = auspicious`)
- interpretation: auspicious; whereas a short, flat, veiny thumb is inauspicious.
- EN: "A rounded, well-fleshed thumb (serpent-hood shape) is read as auspicious; a flat, veiny one, inauspicious."
- HI: "गोल, मांसल, सर्प-फण जैसा अंगूठा शुभ माना जाता है; चपटा, नसदार अंगूठा अशुभ।"
- source: Samudrika, v. 35, printed p. 8. school: indian-samudrika · inactive-unsupported

## Cross-school conflicts
No direct contradiction isolated (the traditions emphasize different features: Western joint/nail morphology vs
Samudrika auspicious shapes/marks). Thumb "strength of character" (Western) and auspicious fleshy thumb (Samudrika)
are compatible themes on the same part.
