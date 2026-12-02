# 00 — Executive Summary

**Research checkpoint for MyBhagya's astrology engine** (spec: `../ASTROLOGY_RESEARCH_MASTER_PROMPT.md`).
Research only — **no production code, schema, payment, wallet, auth or consultation was modified.**
Date: 2026-12-02. Full detail in deliverables 01–10 + reproducible `benchmarks/`.

> **STATUS — ASTRO-CP0 (research + validation) COMPLETE.** The user approved the direction (retain
> astronomy-engine; improve the TS architecture; no rewrite, no Python service) and all nine decisions are
> recorded (see §"Decisions"). CP0 added: a **production-code** benchmark that runs the real TS functions
> with a portable golden CI gate (`benchmarks/prod/`); a **near-exact Drik Panchang match** (2024-01-15);
> a full **AI-integrity trace** (`06` CP0-E); a **deterministic interpretation-engine spec** (`04` CP0-D);
> and the **ASTRO-CP0..CP11 roadmap** (`09`). Implementation is **not** started — awaiting approval of ASTRO-CP1.

---

## The one-paragraph answer
MyBhagya's astrology core is **already a genuinely deterministic, well-engineered system** — not the naive
AI build the brief assumed. Its `astronomy-engine` positions agree with **Swiss Ephemeris to ≤0.6 arcminutes**
(first-party benchmark), its conventions (Lahiri sidereal, geocentric, whole-sign, mean node, Vimshottari,
36-point Ashtakoota, Drik Muhurta) match the mainstream Vedic standard, and AI is mostly confined to
*interpretation* with real output validation. **The right strategy is targeted improvement, not a rewrite:**
keep the MIT engine, consolidate shared calculation, close two small "AI-does-calculation" leaks, add
coverage (vargas/Shadbala/Manglik/knowledge DBs), and formalise a documented, reproducible calculation
standard. Swiss Ephemeris should be a **validation reference**, not a production dependency (its AGPL licence
would otherwise force open-sourcing the backend, or a CHF 700 licence).

## How MyBhagya currently works
- Express/TS backend, Prisma/Neon, Razorpay, Socket.io. **No Python, no Swiss Ephemeris.**
- Deterministic core in `modules/gemstone/*` + `modules/muhurat/*` on **astronomy-engine** (MIT): planets,
  ascendant, D1/D9, nakshatra/pada, dignity, Vimshottari dasha, full Panchang, 36-pt Ashtakoota, Muhurat.
- Professional timezone/DST handling (IANA/ICU). Honest uncertainty & "not calculated" labelling.
- AI (OpenRouter, cheap `gemma-3-27b-it`) writes interpretation over computed facts, constrained by
  `plainAstrology.ts` ("never invent or change placements"). Tarot/Horoscope use genuine structured validation.

## How competitors appear to work (confirmed vs inferred)
- **CONFIRMED (open source):** PyJHora (AGPL) & VedAstro (MIT) wrap Swiss Ephemeris; deterministic classical
  rules. Jagannatha Hora (freeware) = Swiss Eph.
- **OBSERVED/INFERRED:** AstroSage, Prokerala, AstroSeek, Drik Panchang use Swiss-Eph-class engines + Lahiri
  sidereal + geocentric; interpretations historically from **astrologer-authored template/rule databases**,
  not LLMs (LLM chat is a recent add-on). *Identical output does not prove identical internals* — not claimed.
- Their durable edge is **breadth + curated content**, not a better ephemeris. MyBhagya's accuracy already matches.

## Most suitable libraries
- **Production: keep `astronomy-engine` (MIT)** — sufficient accuracy, permissive, pure-JS, no native build/Python.
- **Validation reference: Swiss Ephemeris** (`swisseph-wasm`/`sweph`, AGPL) — dev/CI only, never shipped.
- **Vedic rules:** implement in TS using PyJHora/classical texts as *specification* (not copied AGPL code).
- **Knowledge:** fixed DBs — numerology tables (deterministic), public-domain scripture + licensed
  translations, tarot meanings, licensed name datasets.

## Benchmark results (first-party, reproducible — §05)
- Planets: MyBhagya vs Swiss Eph **≤0.6′** across 12 profiles (historical, international, boundary).
- Ayanamsa: constant **14.5″** offset (precession rate matches exactly) — a **convention choice**
  (ICRC-official @23.85306° vs Swiss-Eph @23.857092°), not a defect.
- **Tithi is ayanamsa-invariant — proven** (identical at ayanamsa 0 / 23.85 / 99.12).
- Geo vs topo Moon: up to **52′**, flips nakshatra/pada in 3/12 boundary cases — **convention** (geocentric is
  the Drik national standard; keep as default, expose topo as option).

## Which features can drop AI / must keep it
- **Drop/none-needed (deterministic):** Kundali calc, Ashtakoota, Gemstone rules, Numerology, Baby Name,
  Vehicle Number, Muhurat, Karma Sankhya, Tarot draw.
- **Two AI leaks to ELIMINATE:** (1) sun-sign "compatibility %" invented by AI (`chatgptService`); (2)
  chart-interpretation **402→mock fallback** settled as real.
- **Keep AI (Category E, genuine value):** interpretation phrasing, conversational Guru/Karma guidance (as
  verified RAG), translation/localisation — always over verified structured data, never originating facts.

## Recommended architecture (§08)
**Hybrid, TS-first, no new runtime:** one cached **BirthProfile** backs all features → shared Vedic rule /
numerology / knowledge / (optional CV) engines → **strict AI interpretation contract** → unchanged
wallet/auth/consultation. Swiss-Eph only in CI as a regression gate. Every result carries calculation metadata.

## Estimated effort (relative, not padded; ASTRO-CP naming per §09)
- **Low:** ASTRO-CP1 (benchmark→CI; harness already built in CP0), CP2 (AI-integrity fixes + dead-code
  cleanup), CP3 (BirthProfile consolidation), CP4 (standards/metadata, defaults unchanged).
- **Medium:** CP5 (Manglik/gemstone), CP6 (vargas/Shadbala/Ashtakavarga/yogas), CP7 (knowledge DBs +
  deterministic interpretation engine), CP8 (personalised horoscope + Bhavishya transit/dasha), CP9 (spiritual RAG).
- **Scoped/decide:** CP10 palmistry CV (education vs hand-metrics vs trained line model). CP11 full regression.
See §09 for acceptance criteria, tests, compatibility and rollback per checkpoint.

## Licensing & financial (§07)
- astronomy-engine MIT (free, clean). **Swiss Eph AGPL → CHF 700 pro if ever in prod** (default: avoid). ⚖️
- Scripture translations, baby-name datasets, tarot artwork, CV datasets — **licence review needed.** ⚖️
- AI cost already modest/tracked; removing leaks saves their specific token cost — pull real figure from the
  admin cost registry (no invented %).

## Key risks
- Treating **convention differences as bugs** (ayanamsa/node/geo-topo) — all are legitimate; expose, don't "fix" blindly.
- **AGPL contamination** if Swiss-Eph/PyJHora code enters the product.
- **Dataset/translation copyright** for scripture/names/tarot art.
- Varga/Shadbala correctness needs **astrologer validation**, not just code.

## Decisions — RECORDED (user, 2026-12-02)
1. **Retain astronomy-engine** as the production engine. ✅
2. **Swiss Ephemeris = validation reference only** — no production dependency, no CHF 700 purchase now. ✅
3. **Retain current Lahiri anchor** (23.85306°, ICRC-official) until competitor comparison justifies a change. ✅
4. **Retain geocentric, mean Rahu/Ketu, whole-sign** defaults; **no unnecessary user-facing calc settings.** ✅
5. **Retain current Dasha, Varga, gemstone conventions** until researched, benchmarked & 🔬 reviewed. ✅
6. **Datasets:** public-domain / permissive / in-house only; **no purchases without approval.** ✅
7. **Palmistry:** long-term = genuine CV palm-line analysis; research first; **keep dormant until validated.** ✅
8. **AI** for interpretation/translation/chat only; **all facts from deterministic/verified sources.** ✅
9. **AI integrity fixes** approved in direction → land in **ASTRO-CP2** (separate checkpoint, not yet started). ✅

### Still-open sign-offs (deferred into their checkpoints; defaults unchanged until then)
- 🔬 Astrologer: any future ayanamsa/node/frame change (CP4); dasha-year, varga sequence, gemstone school,
  Manglik ruleset (CP5/CP6).
- ⚖️ Legal: scripture-translation + baby-name + tarot-art licensing (CP7); confirm no AGPL (Swiss-Eph/PyJHora)
  ever enters the shipped product.

**Next gate:** approve **ASTRO-CP1** (production benchmark → CI) to begin implementation. Nothing starts until then.

---

## MANDATORY 15-feature comparison matrix (master prompt §15)

| # | Feature | Current impl | Current calc method | Current AI | Relevant competitors | Competitor method | Evidence conf. | Recommended library | Custom algorithms needed | Knowledge datasets | Proposed AI | Licence notes | Complexity | Dependencies | Priority |
|---|---------|-------------|---------------------|-----------|---------------------|-------------------|----------------|--------------------|--------------------------|--------------------|-------------|---------------|-----------|--------------|----------|
| 1 | Tarot | FE draw + AI interp | RNG draw, 78-card validate | interp only (validated) | tarot apps | draw+meaning DB (+AI) | High | none (astronomy-engine n/a) | reversed meanings | tarot meaning DB (own) | phrasing | RWS art PD ⚖️ | Low | knowledge DB | Med |
| 2 | Daily Horoscope | AI generic (cached) | none (sun-sign text) | generates all | AstroSage/AstroYogi | templates/transits | High | astronomy-engine (transits) | transit/dasha personalise | template DB | reduce→phrasing | — | Low–Med | BirthProfile | Med |
| 3 | Janma Kundali | deterministic | astronomy-engine + Lahiri | interp only | AstroSage/Prokerala/JHora/PyJHora | Swiss Eph + Lahiri | High | **astronomy-engine (keep)** | vargas, Shadbala, Ashtakavarga, yogas | — | phrasing | MIT clean | Med–High | BirthProfile | **High** |
| 4 | Love Compatibility | deterministic 36-pt | Ashtakoota (Moon sid) | interp only | AstroSage/Prokerala | Swiss Eph + koota tables | High | astronomy-engine | Manglik, Navamsa compat | koota tables (have) | phrasing | clean | Med | BirthProfile | **High** |
| 5 | Hasta Rekha (Palm) | none (dormant) | — | (would be AI vision) | palm apps | AI vision / heuristics | Med | MediaPipe/OpenCV (Apache-2.0) | line-detection model | palm dataset ⚖️ | interp over metrics | dataset ⚖️ | High | CV model | Low (dormant) |
| 6 | Ratna (Gemstone) | deterministic rules | functional benefic + dasha | explanation | AstroSage | rule engine | High | astronomy-engine | versioned gemstone rules 🔬 | gem catalog (have) | explanation | clean | Med | BirthProfile | Med |
| 7 | Namank (Numerology) | FE deterministic | Chaldean/Pythagorean tables | legacy canned (off) | numerology sites | fixed tables | High | none | verify FE tables | letter tables | none | facts, not © | Low | — | Med |
| 8 | Baby Name | deterministic Panchang | Nakshatra-pada → syllable | — | AstroSage name finder | nakshatra→syllable+DB | High | astronomy-engine | — | **licensed name DB** ⚖️ | none/phrasing | dataset ⚖️ | Low–Med | BirthProfile | Med |
| 9 | Vehicle Number | deterministic | digit numerology | — | numerology sites | digit reduction | High | none | — | — | none | clean | Low | — | Low |
| 10 | Muhurat | deterministic rules | Panchang + Muhurta rules | — | Drik/AstroSage | Panchang + rule lists | High | astronomy-engine | Choghadiya/Hora/Abhijit/Tara-Bala | rule lists (have) | none | clean | Med | BirthProfile | Med |
| 11 | Know Your Karma | symbolic score + AI chat | points table (not astro) | chat | AI astro apps | RAG/chat | High | none | — | teachings DB | chat (RAG) | clean | Low | knowledge DB | Low |
| 12 | Divya Margdarshak | AI grounded chat | Panchang context + guards | conversation | AI astro apps | RAG + chart ctx | Med | astronomy-engine | citation verification | scripture/teaching DB | **RAG (keep)** | translation © ⚖️ | Med | BirthProfile+DB | Med |
| 13 | Karma Sankhya | symbolic score | points/68·100 | — | none (no method) | — | High | none | — | — | none | clean | Low | — | Low |
| 14 | Bhavishya Marg | (uses engine) | natal vs transit + dasha | interp | AstroSage transit | transit+dasha+template | Med | astronomy-engine | transit/ingress timeline | — | phrasing | clean | Med | BirthProfile | Med |
| 15 | Divya Shloka | FE catalog | fixed verse catalog | select/explain | scripture apps | fixed DB | Med | none | citation verification | **scripture DB (PD+licensed)** ⚖️ | select/explain | translation © ⚖️ | Low–Med | knowledge DB | Med |

**Priority rationale:** Kundali (3) and Compatibility (4) are highest — they are the shared-engine foundation
most features reuse (§16). Build the BirthProfile once; everything else composes on it.
