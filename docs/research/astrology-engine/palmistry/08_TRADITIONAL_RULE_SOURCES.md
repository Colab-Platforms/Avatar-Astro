# 08 — Traditional Palmistry Rule Sources (ASTRO-CP3)

For the CP5 interpretation engine. Goal: author our own versioned rules from **documented, commercially-usable
or public-domain** palmistry traditions — never copy competitor report text. 👁️ = qualified palmistry-expert
review required before presenting as authoritative within a named tradition. Access date 2026-12-02.

## Documented systems (to cite, not copy)
| Tradition / source | Nature | Usability |
|---|---|---|
| **Cheiro** (*Cheiro's Language of the Hand*, 1897) | Western classical; hand types, major lines, mounts | Text is **public domain** (pre-1929); ideas not copyrightable — author our own phrasing |
| **William Benham** (*The Laws of Scientific Hand Reading*, 1900) | systematic mounts + lines | Public domain; good for mount/line structure |
| **Samudrika Shastra / Hast Rekha** (Indian classical) | Vedic palmistry; lines, mounts, signs | Traditional/public-domain concepts; verify any specific modern translation's copyright ⚖️ |
| Modern authors (Fenton/Wright, etc.) | contemporary synthesis | **Copyrighted** — reference for structure only, do not copy text ⚖️ |

**Rule:** facts/associations (e.g. "square palm + short fingers → Earth hand → practical temperament") are
not copyrightable; specific authored prose is. We write our own concise text per rule, with a cited source.

## What the current product already encodes (keep, extend)
- **Hand-shape → element (Earth/Air/Fire/Water)** with traditional temperament/career/relationship notes —
  already in `PalmReading.tsx` (fixed text chosen by measured shape). Sources: Cheiro/Benham element system.
- Finger-proportion and thumb-angle associations (partially via mount strengths).

## Rule catalogue to author (CP5), each: id + source + required detected feature + text (+ i18n)
- **Hand shape** (have): Earth/Air/Fire/Water → personality / career / relationships.
- **Heart line** (Stage 2, needs detection): length, curve (curved=expressive / straight=reserved), start
  position, chained/broken (only if reliably detected; else omit).
- **Head line** (Stage 2): length, straight vs sloping, joined/separate from life line at start.
- **Life line** (Stage 2): curve/sweep around the thumb, length — **explicitly NOT a lifespan measure**.
- **Fate / Sun lines** (Stage 2+, low reliability): present/absent, strength — only if detection confidence
  is high; otherwise NOT_SUPPORTED.
- **Mounts** (position reliable; prominence a proxy): Jupiter/Saturn/Sun/Mercury/Venus/Moon/Mars associations
  — label prominence as geometry-derived, not measured 3-D elevation.
- **Finger proportions**: index vs ring, finger length vs palm.

## Interpretation guardrails (directive §8, enforced by CP2 `analysisResult` + guards)
- Every interpretation links to an **actual detected/measured** feature; missing feature ⇒ no text.
- Low-confidence detections excluded or clearly qualified. Contradictions surfaced transparently.
- Present as **traditional/cultural guidance, not scientific prediction**. No medical diagnosis, no lifespan/
  death dates, no guaranteed financial/relationship/career outcomes. **Life Line ≠ lifespan.**
- No numeric luck/health/wealth/success scores unless a transparent, labelled methodology is approved.
- Basic report must render with **no LLM**; AI only phrases/translates approved, sourced content.

## Where traditional schools disagree
- Line start/termination naming, mount boundaries, and "ideal" line shapes vary between Western (Cheiro/Benham)
  and Indian (Samudrika) systems. **Pick one documented convention per rule, state it, and 👁️ have an expert
  confirm** before presenting as authoritative within that tradition.

## Actions before CP5
1. Engage a qualified palmistry expert 👁️ to validate the rule set and the "good-enough-to-present" bar.
2. Finalise per-rule sources (prefer public-domain Cheiro/Benham + Samudrika concepts); clear any modern
   translation ⚖️.
3. Author concise, original, localizable rule text — no copied competitor/author prose.
