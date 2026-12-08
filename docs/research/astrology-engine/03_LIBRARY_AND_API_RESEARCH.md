# 03 — Library & API Research (Phase C)

Evidence class per item: **CONFIRMED** (official docs/source/first-party run), **OBSERVED**, **INFERRED**,
**UNKNOWN**. Access date 2026-12-02. Sources consolidated in `10_RESEARCH_SOURCES.md`.

> **Framing from the benchmarks (§05):** MyBhagya's current engine (`astronomy-engine`) already matches
> Swiss Ephemeris to **≤0.6′** for all planets. So this research evaluates libraries against *that bar* —
> the question is coverage, licensing and maintenance, **not** raw accuracy, which is already sufficient.

---

## A. Astronomical calculation engines

| Library | Lang | License | Accuracy vs Swiss Eph | Vedic/sidereal | Notes |
|---------|------|---------|------------------------|----------------|-------|
| **astronomy-engine** (current) | JS/TS/C/Py/C# | **MIT** (CONFIRMED, installed pkg) | **≤0.6′** (CONFIRMED, §05) | No built-in sidereal/ayanamsa/houses — app adds them | Pure analytical (VSOP87/ELP-class). No data files. Thread-safe, tiny, zero-dep. Powers the whole engine today. |
| **Swiss Ephemeris** (`pyswisseph`, `sweph`, `swisseph-wasm`) | C + bindings | **AGPL-3.0 OR CHF 700 pro** (CONFIRMED) | reference (±0.001″ with JPL files) | Full: 40+ ayanamsas incl. Lahiri, all house systems, sidereal | Gold standard. AGPL copyleft is the blocker for proprietary SaaS (see §07). `.se1` data files optional (Moshier fallback ~<1′). |
| Skyfield | Python | MIT | sub-arcsec (JPL DE kernels) | No Vedic layer (raw astrometry) | Needs BSP kernel files; heavier; Python-only. Great accuracy, no astrology layer. |
| PyEphem | Python | LGPL/MIT-ish | arcsec (older VSOP) | No Vedic layer | Legacy; superseded by Skyfield. |
| Astropy | Python | BSD-3 | sub-arcsec | No Vedic layer | Huge dependency; overkill for ephemeris-only. |
| Astronomia (JS) | JS | MIT | ~arcmin | No Vedic layer | Meeus algorithms; comparable class to astronomy-engine but less maintained for this use. |

**Takeaway.** For production, **astronomy-engine (MIT) is the right base**: sufficient accuracy, permissive,
pure-JS (fits the Express/TS backend, no native build on Render, no Python service). Swiss Ephemeris is the
**validation reference** (dev/CI only, AGPL acceptable for non-distributed internal testing) and the fallback
if arcsecond precision or exact Swiss-Eph-parity output is ever required.

### Swiss Ephemeris deep-dive (master prompt §6)
- **Data sources:** compressed JPL DE431-derived `.se1` files; Moshier analytic fallback when absent
  (~<1′, CONFIRMED by our Moshier-mode benchmark agreeing to ≤0.6′).
- **Ayanamsa:** `swe_set_sid_mode(SE_SIDM_LAHIRI,…)`; `swe_get_ayanamsa_ut` returns **mean** Lahiri (no
  nutation); `swe_get_ayanamsa_ex_ut` with ephemeris flag returns **true** (nutation-included). Our
  first-party run: Lahiri = 23.857092° @ J2000 (CONFIRMED). Also offers TRUE_CITRA (27), Raman, KP, etc.
- **Nodes:** `SE_MEAN_NODE` (10) and `SE_TRUE_NODE` (11) — both first-class; mean vs true is a user choice.
- **Houses:** `swe_houses_ex` / `swe_houses_armc` — Placidus, Koch, whole-sign ('W'), equal, Sripati, KP, etc.
- **Node bindings:** `sweph` (native N-API, 100% coverage, TS, maintained, AGPL — needs node-gyp/prebuilds
  on Render), `swisseph` (old, native), `swisseph-wasm` (WASM, zero-dep, what we used, AGPL). **No
  permissively-licensed WASM Swiss-Eph exists.**
- **Licensing:** AGPL network clause triggers for SaaS; CHF 700 one-time pro license removes it (99-yr,
  covers server/SaaS). The master prompt's warning holds: **a separate microservice does NOT auto-resolve
  AGPL** — AGPL §13 covers "users interacting remotely over a network," which can reach through an internal
  service. Needs legal review (§07).

## B. Vedic astrology libraries (the astrology layer on top of an ephemeris)

| Library | License | Scope | Relevance to MyBhagya |
|---------|---------|-------|------------------------|
| **PyJHora** | **AGPL-3.0** (CONFIRMED) | Near-complete JHora/PVR Narasimha Rao: all vargas (D1–D60), Shadbala, Ashtakavarga, Vimshottari + many dashas, yogas, Panchang, Muhurta, KP. Wraps Swiss Eph. | Best **reference** for traditional rules/algorithms and expected outputs. AGPL ⇒ cannot copy code into proprietary product; use as a *specification & validation* source, re-implement independently. |
| **VedAstro** (.Python/.NET) | **MIT** (code) but **bundles Swiss Eph (AGPL)** | 684 calculations, charts, Shadbala, dashas, open API | MIT code is reusable, but the bundled Swiss Eph remains AGPL for distribution. Useful algorithm reference; same ephemeris-licensing caveat. |
| Jagannatha Hora (desktop) | Freeware (not open source) | Full professional JHora; Swiss Eph | Reference for **output comparison** (validate our dasha/varga/panchang). |
| `vedicastro`, `jyotisha` (various PyPI) | mixed (check each) | Panchang/Jyotisha calcs | Secondary references; verify license individually before any reuse. |

**Key point:** an ephemeris ≠ a Vedic engine. The *traditional rules* (vargas, dignity, yogas, dashas,
Ashtakoota, Muhurta) are algorithms MyBhagya must own. The permissive path is: **astronomy-engine (MIT) +
independently implemented Vedic rules** (PyJHora/classical texts as the documented *specification*, not
copied code). MyBhagya already does exactly this for D1/D9/Panchang/Ashtakoota/Muhurat — gaps are coverage
(more vargas, Shadbala, Ashtakavarga) not approach.

## C. Supporting libraries

- **Timezone:** current `Intl`/ICU approach (CONFIRMED correct in §05) needs no extra lib. `timezonefinder`
  (Py) / `tz-lookup`/`geo-tz` (JS) only needed if deriving IANA zone from lat/long server-side; today the
  frontend supplies the zone with the place.
- **Numerology:** no library needed — Chaldean & Pythagorean are **fixed deterministic lookup tables**
  (Pythagorean A=1…I=9 alphabetical; Chaldean 1–8 by sound, **no 9**, e.g. F/P=8, I/J/Q/Y=1). CONFIRMED.
  Implement in-house (MyBhagya already does, in `frontend/NameDestinyReport`); **AI must never compute these.**
  Audit the FE tables against the standard charts (Phase D task).
- **Computer vision (palmistry):** **MediaPipe Hand Landmarker = 21 hand keypoints only; it does NOT detect
  palm lines** (CONFIRMED — matches master-prompt warning). Palm-line (heart/head/life/fate) detection needs
  a **separate trained model** (principal-line segmentation + K-means line classification; e.g. research
  project *View-Invariant Machine Palmistry*). Options: (a) education-only; (b) MediaPipe landmarks →
  deterministic hand-shape/proportion/mount measurements + traditional interpretation (no line *reading*);
  (c) full custom-trained line-detection model (needs labelled palm dataset, significant effort). Licensing:
  MediaPipe Apache-2.0; OpenCV Apache-2.0 (4.x). Training datasets have their own licenses — verify. Feature
  is **dormant** today, so this is a design decision, not a live fix.
- **Scripture / Sanskrit:** **source Sanskrit verses are public domain**; **translations/commentaries are
  copyrighted** (per author). Usable sources: GRETIL (Göttingen, per-edition academic license), IIT-Kanpur
  Gita Supersite, public-domain translations (e.g. Telang/SBE, Edwin Arnold), CC0 verse compilations,
  `bhagavadgita.io`/`vedicscriptures` APIs. **Plan:** fixed, sourced verse DB keyed by chapter/verse; AI may
  *select/explain* but must **never generate verses or references** (§7.15, §12). Licensing per translation
  must be cleared (§07).

## D. Third-party astrology APIs (Option 4 inputs)

| API | Engine | Model | Notes |
|-----|--------|-------|-------|
| Prokerala | Swiss Eph (OBSERVED/reported) | paid, per-call | Kundli, Panchang, dasha, matching. Vendor lock-in; recurring cost; data leaves our infra. |
| AstrologyAPI / VedicRishi | Swiss Eph (reported) | paid subscription | Broad Vedic coverage incl. interpretations. |
| FreeAstrologyAPI / astrology-api.io | Swiss Eph (reported) | freemium/paid | Cheaper; reliability/SLA varies. |
| (current) `astro-api-1qnc.onrender.com` | unknown (DEAD in prod) | self-hosted free Render | **Not mounted** in live app (§01 §5a). Recommend delete. |

**Takeaway.** External APIs add recurring cost, privacy exposure (birth data leaves infra) and vendor
lock-in while duplicating what the in-house engine already does to ≤0.6′. Not recommended as the primary
path; possibly a *cross-check* source only.

## Phase C conclusions
1. **Production engine: keep astronomy-engine (MIT).** Add a thin, independently-written Vedic rules layer
   (already largely present) for coverage gaps.
2. **Swiss Ephemeris: validation reference only** (dev/CI, AGPL ok internally); adopt in production only if
   exact Swiss-Eph parity is a product requirement — and then budget the CHF 700 pro license + legal review.
3. **No Python service required** for accuracy (Option 2 is not justified by the benchmark). Reconsider only
   if adopting PyJHora-scale coverage faster than re-implementing in TS.
4. **Numerology/scripture/palmistry** are knowledge-DB / CV problems, not ephemeris problems — handled in §04.
