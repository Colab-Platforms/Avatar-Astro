# 09 — Palmistry Literature Catalogue, Licensing Matrix & School Comparison (ASTRO-CP4B)

Real sources, verified URLs, access date 2026-12-02. Interpretation text in our deliverables is our own
concise summary of traditional concepts (allowed) — **never** copied competitor report prose. Evidence class
noted. ⚖️ = confirm the specific edition/translation before commercial shipping.

## Source catalogue + licensing matrix
| ID | Title / Author | Year | School | Access (verified) | Copyright / commercial use | Extraction quality | Coverage |
|----|----------------|------|--------|-------------------|----------------------------|--------------------|----------|
| `cheiro-pfa-1916` | *Palmistry for All* — Cheiro (L. Hamon) | 1916 | Western classical | **Project Gutenberg #20480** (gutenberg.org/ebooks/20480); ibiblio mirror; Internet Archive | **Public domain (US)**; commercial OK (CONFIRMED pre-1929) | High (clean HTML/txt) | Head, Heart, Life, Fate, mounts, signs |
| `benham-1900` | *The Laws of Scientific Hand Reading* — W. G. Benham | 1900 | Western classical | **Internet Archive** (lawsscientifich00benhgoog; in.ernet.dli.2015.200302); chestofbooks | **Public domain (US)**; commercial OK | High | Very detailed: lines (Ch V–X), mounts (Ch XIX–XXV) |
| `heron-allen-1885` | *A Manual of Cheirosophy* — E. Heron-Allen | 1885 | Western classical | Internet Archive | Public domain (US) | Medium | Historical method, hand types |
| `samudrika-tradition` | Hast Samudrika Shastra (traditional concepts) | — | Indian/Vedic | Wikipedia + educational summaries; **specific modern translations are ©** ⚖️ | Concepts traditional/PD; modern print translations copyrighted | Medium (concepts, not a single text) | Lines (Hriday/Mastishk/Jeevan/Bhagya Rekha), mounts, signs |

**Rule:** facts/associations are not copyrightable; specific authored prose is. We cite the public-domain
work + chapter and write original summaries. For Indian material, cite the *tradition* and name a specific
public-domain/licensed edition before shipping a quote ⚖️ (do not treat "Samudrika Shastra" as one book).

## Actual content extracted (grounded, read directly)
From **Cheiro, *Palmistry for All*** (fetched 2026-12-02):
- **Ch II (Head Line):** long/well-marked = strong mentality; short = limited; running **straight across** =
  practical/level-headed; **sloping toward the Moon** = imaginative/artistic (excess = "slave of imagination");
  **joined to Life at start** = "highly sensitive … inclines toward caution"; **separated** = "independence of
  thought, quickness of judgment."
- **Ch III (Life Line):** **well-curved into the palm** = robust constitution/vitality; **close to the thumb**
  = "more delicate constitution, less force of animal magnetism." (NOT a lifespan measure.)
These are encoded as `source-grounded` rules in the CP4C PoC (`poc/rule-engine/ruleEngine.mts`). Benham
Ch V (Heart Line) start-mount/curve distinctions are encoded as `traditional-consensus` (summarised; verbatim
Benham quotes to be lifted in CP5B).

## Indian (Samudrika) vs Western classical — where they agree / differ
- **Agree (broadly):** four major lines (Heart/Head/Life/Fate ↔ Hriday/Mastishk/Jeevan/Bhagya Rekha); the
  head line = mind/intellect; heart line = affection; mounts named for the same planets.
- **Differ:** emphasis + some meanings. E.g. a head line **joined to life at origin**: Western (Cheiro) =
  "sensitive/cautious"; Samudrika often = strong family attachment/prudence. **The engine presents these as
  SEPARATE school-tagged readings and never silently merges them** (demonstrated in the PoC school-filter test).
- Simian line / special signs (trident, fish, star, cross, mystic cross, M, square, island) appear in both
  traditions with overlapping but not identical meanings → each tagged by school + source.

## Feature-taxonomy summary (full matrix in `10_...`)
Major lines (Heart/Head/Life/Fate), secondary (Sun/Mercury/marriage/travel/intuition/wrist), line
characteristics (length/shape/slope/continuity/branches/islands/chains/forks/intersections/origins/
terminations), mounts (Jupiter/Saturn/Sun/Mercury/Venus/Moon/Upper-Lower-Plain Mars), hand+finger
(Earth/Air/Fire/Water, ratios, thumb), special signs, predictive themes (personality/career/relationships/
finance/creativity/communication/leadership/spirituality/strengths/challenges). For each, `10_...` records:
traditional interpretation · source · required observable · required measurement · detection feasibility ·
current support · exceptions · school differences · expert-review status.

## Honesty / limits
- No references fabricated; only sources actually located are listed. Indian-tradition specifics are cited at
  tradition level pending a named public-domain edition ⚖️.
- Illustrations/diagrams in these books may have separate rights — do not reuse scans without checking ⚖️.
- Nothing here is expert-validated; all extracted rules are `expertReviewStatus: unreviewed`.
