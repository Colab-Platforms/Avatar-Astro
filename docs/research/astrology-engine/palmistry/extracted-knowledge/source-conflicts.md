# Extracted knowledge — SOURCE CONFLICTS

Agent B, 2026-12-07. Register of contradictory or divergent interpretations. Per directive, these are
**recorded, never silently merged**. The engine presents each reading school-/source-tagged; where two rules
on the same feature genuinely disagree, set `conflictsWith` and surface both with provenance.

Legend: **Divergence** = different emphasis, reconcilable by context/hand-type. **Conflict** = incompatible
claims on the same feature. **Within-tradition correction** = a source explicitly overturning an older reading.

---

## 1. Head/Life separated origin — *Divergence* (within Western)
- Cheiro (*Language of the Hand*, Ch VII p.90): a **modest** gap = energy, self-confidence, independent
  judgement (positive); only a **very wide** gap = foolhardiness.
- Heron-Allen (*Practical Cheirosophy*, Part IV p.110): treats separation broadly as self-reliance **tending to
  foolhardiness**, with less of a "modest gap is good" nuance.
- Resolution: keep both; Cheiro's gap-width modifier (`loth.head.origin.very-wide`) is the reconciler. No hard
  conflict, but the moderate-gap case reads more positively in Cheiro than in Heron-Allen.
- ids: `loth.head.origin.separated` vs `heron.head.origin.separated`.

## 2. Girdle of Venus — *Within-tradition correction* (Cheiro)
- Older cheiromancy: the Girdle of Venus = sensuality/dissipation.
- Cheiro (Ch XV, p.112): explicitly says he has **never** found it to indicate that sensuality except on a
  broad, thick hand; recasts it as a highly-strung, sensitive, moody temperament.
- Resolution: adopt Cheiro's corrected reading (`loth.girdle-of-venus`); flag the older reading as superseded.

## 3. Star on the Mount of Luna — *Within-tradition correction / Conflict* (Cheiro vs older cheiromants & Heron-Allen)
- Older cheiromants / Heron-Allen (Part IV p.105): an **angle or circle on the Moon mount → danger of death by
  drowning**; a large star → hysteria/madness.
- Cheiro (Ch XVIII, p.123): explicitly **rejects** the drowning reading; a star on Luna = celebrity through the
  imaginative faculties (only secondarily, with a head line ending there, a loss of mental balance).
- Resolution: record both, tagged. Prefer Cheiro's non-fatal reading; the "death by drowning/madness" claims are
  in any case **excluded** by the medical/death directive.
- ids: `loth.sign.star.luna` (kept) vs Heron-Allen Moon-mount drowning clause (excluded).

## 4. Line of Health / Liver absence — *Divergence* (Western)
- Cheiro (Ch XIII, p.109): absence = a robust constitution (framed medically).
- Heron-Allen (Part IV, p.119): absence = great vivacity of manner and conversation (framed as temperament).
- Resolution: both point the same direction (absence is favourable); we keep the **non-medical** Heron-Allen
  framing as the retained reading (`heron.health.absent`).

## 5. Western characteristic model vs Samudrika figure/reach model — *Divergence (structural)*
- Western (Cheiro, Heron-Allen): meaning from line **characteristics** — length, slope, origin region, continuity.
- Samudrika: meaning from **figures** (fish, conch, lotus…), **vertical-line reach** to named fingers, and
  **wrist garlands**; plus hand selection by gender (men's right / women's left).
- Resolution: **not merged.** These are parallel systems; the engine filters by `school`. A palm could receive a
  Western reading and a Samudrika reading simultaneously, each tagged — never blended into one sentence.

## 6. Head–Life joined origin — *Agreement, not conflict* (logged for completeness)
- Cheiro (p.88) and Heron-Allen (p.123) **agree**: joined origin = sensitivity/caution. Samudrika reads intellect
  from line **fineness** instead (v.140), a different axis — no contradiction.

## 7. Fate line significance by hand type — *Qualifier, not conflict*
- Cheiro (Ch XI p.102; Ch XII p.106) insists a strong Fate/Sun line means far less on a Conic/Psychic hand than
  on a Square/Spatulate one. Heron-Allen does not stress this. Not a contradiction; record as a Cheiro-specific
  weighting modifier (`loth.combo.hand-type-weights-vertical-lines`).

---

## Excluded-content note
Many apparent "conflicts" in the raw texts concern **lifespan, death-timing, disease, and guaranteed outcomes**
(e.g. where a break "foretells death"). Because those readings are excluded wholesale from the catalogue, the
conflicts around them do not propagate into any shippable rule — but they are the reason several source
statements were dropped rather than reconciled.
