# Extracted knowledge — HAND SHAPES

Agent B, 2026-12-07. `expertReview = unreviewed`. The engine's `observation.ts` models `handType` as the
four-element scheme **Earth / Air / Fire / Water**. Cheiro and Heron-Allen use a **different seven-type
scheme** (Elementary, Square, Spatulate, Philosophic/Knotty, Conic, Psychic, Mixed). Because the Cheiro type
is not in the contract, these rules are **inactive-unsupported** (future field `hand.cheiroType`), and a
Cheiro→element mapping would itself need expert review before use.

Cheiro's governing principle (Part II Ch I, p.70; Ch VIII, p.91): **every line is modified by the hand type**,
and a feature *contrary* to the type's nature is more significant than one in keeping with it.

---

## Western-classical — Cheiro, *Language of the Hand*, Part II Ch VIII (pp. 91–94) — hand type read via the Head Line

### loth.hand.square
- condition: `hand.cheiroType = square` ("useful/practical" hand)
- interpretation: logic, method, reason, science; a practical, methodical worker. A sloping head line here (contrary to type) signals unusually strong imagination applied on a practical base.
- EN: "The Square hand is read as practical, methodical and logical; imaginative gifts on it rest on a practical foundation."
- HI: "वर्गाकार हस्त व्यावहारिक, क्रमबद्ध और तार्किक माना जाता है; इस पर कल्पना की प्रतिभा व्यावहारिक आधार पर टिकी रहती है।"
- source: Cheiro, Part II Ch VIII, p. 92 (and Part I Ch II). school: western-classical · inactive-unsupported

### loth.hand.spatulate
- condition: `hand.cheiroType = spatulate`
- interpretation: action, invention, independence, originality. Natural head line long, clear, slightly sloping.
- EN: "The Spatulate hand is read as active, inventive, independent and original."
- HI: "स्पैचुला-सदृश हस्त सक्रिय, आविष्कारशील, स्वतंत्र और मौलिक माना जाता है।"
- source: Cheiro, Part II Ch VIII, p. 92. school: western-classical · inactive-unsupported

### loth.hand.philosophic
- condition: `hand.cheiroType = philosophic` (knotty)
- interpretation: thoughtful, earnest pursuit of wisdom, somewhat eccentric in applying ideas; a straight head line here turns critical/analytical/cynical.
- EN: "The Philosophic hand is read as thoughtful and wisdom-seeking, a little eccentric in applying ideas."
- HI: "दार्शनिक (गंथिल) हस्त विचारशील और ज्ञान-अन्वेषी माना जाता है, विचारों के प्रयोग में कुछ विलक्षण।"
- source: Cheiro, Part II Ch VIII, pp. 92–93. school: western-classical · inactive-unsupported

### loth.hand.conic
- condition: `hand.cheiroType = conic`
- interpretation: artistic, impulsive, sentiment-loving; head line naturally slopes to the Moon. A straight head line here → artistic talent applied in a practical, market-aware way.
- EN: "The Conic hand is read as artistic, impulsive and sentiment-loving; with a straight Head Line, art turned to practical account."
- HI: "शंक्वाकार हस्त कलात्मक, आवेगशील और भावना-प्रिय माना जाता है; सीधी मस्तिष्क रेखा के साथ कला का व्यावहारिक उपयोग।"
- source: Cheiro, Part II Ch VIII, pp. 93. school: western-classical · inactive-unsupported

### loth.hand.psychic
- condition: `hand.cheiroType = psychic`
- interpretation: visionary, dreamy, idealistic; head line extremely sloping. Rarely practical even with a straight head line.
- EN: "The Psychic hand is read as visionary, dreamy and idealistic."
- HI: "मानसिक (साइकिक) हस्त स्वप्नदर्शी, कल्पनाशील और आदर्शवादी माना जाता है।"
- source: Cheiro, Part II Ch VIII, pp. 93–94. school: western-classical · inactive-unsupported

### loth.hand.elementary
- condition: `hand.cheiroType = elementary`
- interpretation: the most basic type; natural head line short, straight, heavy — a plain, material temperament.
- EN: "The Elementary hand is read as the most basic, material type."
- HI: "प्राथमिक (एलीमेंटरी) हस्त सबसे मूल, भौतिक प्रकार माना जाता है।"
- source: Cheiro, Part II Ch VIII, p. 91. school: western-classical · inactive-unsupported

### loth.hand.type-weights-fate-and-sun  (modifier, cross-feature)
- condition: hand type present with a fate/sun line
- interpretation: a strong Fate or Sun line counts for **far more** on a Square/Spatulate hand than on a Conic/Psychic one (where such vertical lines are "natural" and mean less).
- EN: "The weight of a Fate or Sun Line depends on hand type — worth much more on a practical (Square/Spatulate) hand."
- HI: "भाग्य या सूर्य रेखा का महत्व हस्त-प्रकार पर निर्भर करता है — व्यावहारिक (वर्गाकार/स्पैचुला) हाथ पर कहीं अधिक।"
- source: Cheiro, Part II Ch XI, p. 102 and Ch XII, p. 106. school: western-classical · inactive-unsupported
- → recorded also in `exceptions-modifiers.md`.

---

## Western-classical — Heron-Allen, *Practical Cheirosophy*
Heron-Allen's hand-shape chapters (Part III: Elementary, Spatulate, Conic, Square, Knotty, Pointed hands,
pp. 67–93) were **not extracted in detail** — the OCR of that section is degraded and it was deprioritized
below the lines/mounts. Marked `todo` in the tracker. His Part IV palmistry defers shape nuance to the mounts.

## Indian-samudrika
Samudrika classifies by **overall hand/palm qualities** (colour, fleshiness, line quality) rather than a
geometric shape taxonomy, e.g. a red (aruṇa) palm → wealth; a high, even, warm, lotus-hued, fleshy, smooth
*sole/palm* → royal fortune (vv. 27, 134). These sit in `indian-palmistry.md`. No Western-style shape mapping.

## Cross-school conflicts
The two Western texts share the seven-type scheme; no contradiction. The element-vs-seven-type modelling gap
is an **integration** issue (needs an expert-reviewed mapping), not a source conflict.
