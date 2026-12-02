# 02 — Competitor Reverse Engineering (Phase B)

**Methodology & boundaries.** Public technical documentation, published calculation examples, observable
input/output behaviour, open-source implementations, and **numerical output comparison** against our own
engine (§05). No authentication, paywalls, rate-limits or anti-bot protections were bypassed; no proprietary
source or copyrighted report content was copied. Evidence class on every claim: **CONFIRMED** (official
docs / inspectable OSS), **OBSERVED** (public behaviour/output), **INFERRED** (comparison, not internal
confirmation), **UNKNOWN**.

> **On REA / client-side inspection.** The target competitors compute **server-side**; their public
> JavaScript bundles and network calls expose *API shapes and exposed conventions* (ayanamsa menus, house
> options, input fields) but **not** the calculation engine. Therefore the strongest reverse-engineering
> lever here is **documented method + controlled output comparison** (our benchmark approach), not client
> bundle decompilation. Per the master prompt's own rule: *identical output does not prove identical
> internals* — so engine attributions below are marked OBSERVED/INFERRED unless the project is open source.

---

## 1. Engine & convention summary (cross-feature)

| Platform | Engine | Ayanamsa | Frame | Nodes | Interpretation method | Evidence |
|----------|--------|----------|-------|-------|----------------------|----------|
| **AstroSage** | Swiss Ephemeris | Lahiri (sidereal) default | Geocentric (Drik) | mean + true offered | Large **hand-authored / templated** content DB + rule engine (predates LLMs); AI chat added recently | OBSERVED/INFERRED (widely documented) |
| **Prokerala** | Swiss Ephemeris | Lahiri default | Geocentric | mean + true | Template + rule-based reports; paid API | OBSERVED (docs) |
| **AstroSeek** | Swiss Ephemeris | many ayanamsas, 6 house systems | Geo (topo option) | mean + true | Rule/template interpretations | OBSERVED (exposed options) |
| **Drik Panchang** | Drik Ganita (own, Swiss-Eph-class) | Lahiri (**~0.4′ above IAE-official**) | **Geocentric apparent** (topo only for rise/set) | — | Panchang tables, no AI | OBSERVED/INFERRED |
| **Jagannatha Hora** | Swiss Ephemeris | Lahiri default (+ many) | Geocentric | mean + true | Deterministic classical rules; no AI | CONFIRMED (freeware docs) |
| **PyJHora** | Swiss Ephemeris (system install) | Lahiri (+ many) | Geocentric | mean + true | **Fully deterministic** classical rules (PVR Narasimha Rao) | **CONFIRMED (AGPL source)** |
| **VedAstro** | Swiss Ephemeris (bundled) | Lahiri (+ others) | Geocentric | mean + true | Deterministic calc API; open | CONFIRMED (MIT code) |

**Cross-cutting confirmations:**
- **Lahiri sidereal + geocentric is the mainstream Vedic standard** (Govt of India Calendar Reform
  Committee 1955, Drik method). MyBhagya matches this. CONFIRMED (secondary/official).
- **"Lahiri" is not a single number.** Swiss-Eph/linear ≈ 23°51′25.5″@2000 + 50.29″/yr; IAE/ICRC-official
  ≈ 23°51′11″@2000 (MyBhagya's anchor); DrikPanchang ≈ +0.4′ vs IAE; True-Chitrapaksha differs by
  arcminutes. **These disagree by up to ~1–2′ and are all legitimately "Lahiri."** ⇒ MyBhagya's ≤14.5″
  difference from Swiss-Eph is *within the spread of recognised authorities* — a convention, not an error.
  CONFIRMED by first-party computation (§05 B2) + multiple sources.
- **Mean vs true node:** all major platforms **offer both**; defaults vary. MyBhagya's mean-node default is
  a legitimate, common choice; exposing true as an option would match competitor flexibility. CONFIRMED.
- **Interpretations without AI:** the established platforms historically generate readings from
  **astrologer-authored template libraries + deterministic rule engines keyed on placements/dignities/
  dashas/yogas**, not LLMs. (LLM chat is a recent *add-on*, not the core report engine.) INFERRED
  (strong): their reports predate LLMs and are internally consistent/repeatable per chart. **This is the
  model MyBhagya should emulate: structured rules + curated content, AI only for phrasing.**

## 2. Feature-by-feature competitor approach (and what we can reproduce)

| MyBhagya feature | Representative competitors | How they compute it | Deterministic? | We can reproduce? |
|------------------|---------------------------|---------------------|----------------|-------------------|
| **Janma Kundali** | AstroSage, Prokerala, JHora, PyJHora | Swiss-Eph positions + Lahiri + whole-sign/other houses; vargas D1–D60; dignities; Vimshottari | Yes | **Yes — already do** (D1/D9); extend vargas/Shadbala/Ashtakavarga from classical rules |
| **Daily Horoscope** | AstroSage, AstroYogi | Mostly **generic Moon-sign/Sun-sign templated** content; some transit-based | Template DB | Yes (curated template DB + optional transit personalisation) |
| **Love Compatibility** | AstroSage "Ashtakoota", Prokerala Guna Milan | Swiss-Eph Moon longitudes → 36-pt Ashtakoota lookup tables; Manglik check; some add Navamsa | Yes | **Yes — already do**; add Manglik + disclose table variants (we already disclose) |
| **Palmistry** | Cheiro-style apps, "Palmistry" AI apps | Mostly **AI-vision or hand-shape heuristics**; few do true line detection | Partly / no | Needs CV model (see §04); competitors are not a strong deterministic reference |
| **Gemstone (Ratna)** | AstroSage gem reco, GemStoneUniverse | **Rule engine** on ascendant lord / functional benefic / dasha; schools differ | Yes (rules) | **Yes — already do**; conflicts need expert ruling |
| **Namank / Numerology** | numerology sites | **Fixed Chaldean/Pythagorean tables** | Yes | **Yes** (fixed tables; verify FE maps) |
| **Baby Name** | AstroSage Nakshatra name finder | Nakshatra-pada → syllable table + name DB | Yes | **Yes — already do**; licence name DB |
| **Vehicle Number** | numerology sites | digit reduction + compatibility (no standard astro link) | Yes (numerology) | **Yes — already do**; honest "no astro rule" stance is more rigorous than most |
| **Muhurat** | Drik Panchang, AstroSage Muhurat | Panchang limbs + Muhurta rule lists (tithi/nak/yoga/karana, Rahu Kalam, etc.) | Yes | **Yes — already do**; deepen event-specific lists |
| **Tarot** | tarot apps | RNG draw + fixed card-meaning DB (+ optional AI phrasing) | Yes (draw+DB) | **Yes — already do** (add reversed + full 78-draw) |
| **Know Your Karma / Guru / Shloka** | AI chat astro apps | RAG over curated spiritual text + chart context | Hybrid | Yes (RAG + fixed scripture DB) |
| **Karma Sankhya** | — (no established method) | — | n/a | Already honest/symbolic — correct stance |
| **Bhavishya Marg** | AstroSage transit/dasha predictions | Natal vs transit + dasha + templated interpretation | Hybrid | Yes (deterministic transit/dasha + templated/AI phrasing) |

## 3. What this confirms for MyBhagya
1. MyBhagya's **engine and conventions already match the mainstream competitor standard** (Swiss-Eph-class
   positions, Lahiri sidereal, geocentric, whole-sign, Vimshottari, 36-pt Ashtakoota, Drik Muhurta).
2. The competitors' **durable advantage is breadth** (all vargas, Shadbala, Ashtakavarga, more dashas,
   Manglik, bigger curated content DBs) and **deterministic rule+template interpretation** — not a better
   ephemeris. MyBhagya's accuracy is already competitive (≤0.6′ vs Swiss Eph).
3. **Reproducible independently:** positions, Panchang, dasha, Ashtakoota, Muhurat, numerology, tarot draw,
   gemstone rules — all without AI and without copying proprietary content. **Not freely reproducible:**
   competitors' proprietary interpretation *text* and name/meaning datasets (licence or author our own).

## 3a. CP0-A — Actual output-comparison runs (2026-12-02)

**Method:** publicly-accessible GET pages + our production engine on identical inputs. No auth/paywall/
anti-bot bypass. Where a site blocked automated access, that is recorded as a blocker (not worked around).

### Drik Panchang — 2024-01-15, New Delhi (OBSERVED, near-exact match) ✅
Source: `drikpanchang.com/panchang/day-panchang.html?date=15/01/2024&geoname-id=1261481` (accessed 2026-12-02).
MyBhagya computed via production `computePanchang` (sunrise reckoning).

| Element | MyBhagya | Drik Panchang | Match |
|---------|----------|---------------|-------|
| Tithi | Shukla Panchami → Shashthi | Shukla Panchami, → Shashthi 02:16 Jan 16 | ✅ exact |
| Nakshatra | Shatabhisha (→ P. Bhadrapada) | Shatabhisha until 08:07, then P. Bhadrapada | ✅ exact |
| Yoga | Variyana | Variyana until 23:11, then Parigha | ✅ (at sunrise) |
| Karana | Bava | Bava until 15:35, then Balava | ✅ (at sunrise) |
| Vara | Monday | Monday | ✅ |
| Masa / VS | Pausha / 2080 | Pausha (Purnimanta) / VS 2080 Nala | ✅ |
| Sunrise | 07:15 | 07:15 | ✅ exact |
| Sunset | 17:45 | 17:46 | ✅ (~1 min) |
| Moon rashi | Aquarius (Kumbha) | Kumbha → Meena 00:37 | ✅ |
| Sun rashi | Capricorn (Makara Sankranti) | Makara | ✅ |

**Finding:** MyBhagya's Panchang matches the Drik national-standard output essentially exactly (sunset differs
~1 min — horizon/refraction rounding). Strong OBSERVED confirmation the Panchang engine is correct and
convention-aligned. *Does not* prove identical internals (both are Drik-method, Lahiri, geocentric).

### Planetary positions / ascendant / rashi / nakshatra / dasha (OBSERVED via engine-proxy)
AstroSage, Prokerala, AstroSeek and Jagannatha Hora are **Swiss-Ephemeris-based** (§1). Our first-party
Swiss-Eph benchmark (`05`, `benchmarks/prod/compare-prod.mts`) already compares production positions to the
**same engine those platforms use**: **≤0.6′ for all planets**, ayanamsa within a 14.5″ convention offset.
So competitor *positional* agreement is established transitively — subject to each platform's chosen
ayanamsa/node/house settings (which shift displayed values by known convention amounts, not errors).

### Blockers (honestly recorded — NOT bypassed)
- **Drik Panchang, historical date (1975-01-14 Varanasi):** request returned a **reCAPTCHA** challenge.
  Per execution boundaries, anti-bot protection was **not** bypassed → comparison not obtained. (MyBhagya's
  own computed values for that date are recorded in `benchmarks/prod/_compare_drik2.mts` output for a future
  manual check against a print/authentic panchang.)
- **AstroSage / Prokerala full Kundli, Ashtakoota, Muhurat, gemstone:** require form POST / account / API key.
  No unauthenticated GET comparison available; not attempted beyond public docs. Prokerala/AstrologyAPI web
  APIs need signup+key (boundary: no subscriptions) → deferred.
- **Jagannatha Hora:** Windows GUI freeware, no headless/programmatic interface → cannot auto-compare;
  manual-only (document as a future manual cross-check).
- **PyJHora:** AGPL Python; needs `pip install pyjhora` + `pyswisseph` (native build). Not installed
  (sandbox build uncertain on this host; AGPL = reference-only, never into product). Swiss-Eph (swisseph-wasm)
  already covers positions; PyJHora's unique value (varga/Shadbala/dasha reference) remains an open item.

### Numerology / gemstone
- **Numerology:** fully deterministic fixed tables (§03/§04); no competitor run needed — any correct
  Chaldean/Pythagorean implementation yields identical numbers by definition. Our FE tables still to be
  spot-verified (§01 §6).
- **Gemstone:** rule-based and school-dependent; competitor outputs diverge by tradition, so output matching
  is not a correctness test. Deferred to expert review (§04 7.5).

## 4. Open competitor items (next sessions)
- **Output-comparison runs:** feed 2–3 synthetic profiles into AstroSage/Prokerala/Drik public calculators
  and tabulate tithi/nakshatra/dasha/Ashtakoota vs ours (expect convention-level deltas; document, don't
  "fix" blindly). Record screenshots/values with access dates in `05`/`10`.
- Optional REA browser capture of one public Kundli page to OBSERVE the exposed ayanamsa/house/node menus
  and input validation (confirms conventions; will not reveal server engine).
- Confirm each platform's **default node** (mean/true) and **nakshatra frame** (geo/topo) from their own
  settings UI (OBSERVED) rather than inference.
