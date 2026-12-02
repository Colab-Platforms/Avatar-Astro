# 10 — Research Sources

All access dates **2026-12-02**. Confidence: **High** (official docs / first-party computation / inspectable
source), **Medium** (reputable secondary, corroborated), **Low** (single/blog secondary, treat as lead).

## A. First-party / primary evidence (High)
- **MyBhagya repository source** — audited files: `backend/src/modules/gemstone/*` (chart.engine.ts,
  analysis.ts, panchang.ts, ashtakoota.ts, kundali.ts, birth.time.ts, babyName.ts, vehicleNumber.ts),
  `modules/muhurat/rules.ts`, `services/dailyHoroscopeService.ts`, `services/chatgptService.ts`,
  `services/astroApiService.ts`, `controllers/interpretationController.ts`, `routes/tarotRoutes.ts`,
  `routes/innerVoiceRoutes.ts`, `utils/plainAstrology.ts`, `modules/payment/toolKeys.ts`,
  `frontend/src/lib/karmaScore.ts`, `config/aiModels.ts`, `config/aiPricing.ts`.
- **First-party computation** — `docs/research/astrology-engine/benchmarks/`:
  - astronomy-engine 2.1.19 (installed, MIT) vs **Swiss Ephemeris 2.10.03** (`swisseph-wasm`, Moshier mode).
  - Outputs: `results.json`, `swisseph-compare.json`. Reproducible via `README.md`.

## B. Swiss Ephemeris (High)
- Swiss Ephemeris programmer's docs — https://www.astro.com/swisseph/swisseph.htm ·
  PDF https://www.astro.com/ftp/swisseph/doc/swisseph.pdf
- Source & licence — https://github.com/aloistr/swisseph/blob/master/LICENSE
- Professional licence contract & price (CHF 700) — https://www.astro.com/swisseph/swephprice_e.htm
- pyswisseph (AGPL-3.0) — https://pypi.org/project/pyswisseph/
- Node bindings: `sweph` — https://www.npmjs.com/package/sweph · `swisseph` — https://github.com/mivion/swisseph
- `swisseph-wasm` (WASM port, used as reference) — npm `swisseph-wasm` (AGPL-3.0).

## C. Ayanamsa / Lahiri convention (High–Medium)
- Jagannatha Hora historical Lahiri tables (Swiss-Eph, true) —
  https://jagannathhora.com/historical-lahiri-ayanamsa-values-tables/ ·
  https://jagannathhora.com/lahiri-ayanamsa-value/ (Medium; corroborated by first-party §05 B2).
- Ayanamsa (Wikipedia) — https://en.wikipedia.org/wiki/Ayanamsa (Medium).
- Lahiri formula ≈ 23°51′25.5″@2000 + 50.29″/yr; ICRC-official J2000 ≈ 23.853222° (Medium, multiple sources).
- Govt of India Calendar Reform Committee (1955, Meghnad Saha): Drik + Lahiri national standard (Medium).

## D. Competitor platforms (Medium — documented/observed; engines server-side)
- AstroSage, Prokerala, AstroSeek use Swiss Eph + Lahiri (reported/observed; see §02). Astrology-API/Vedika
  comparison blogs — https://vedika.io/swiss-ephemeris-vs-prokerala · https://astrology-api.io/blog/ (Low-Med).
- Drik Panchang (Drik Ganita, geocentric; ~0.4′ above IAE) — drikpanchang.com (Observed/Inferred).
- Jagannatha Hora (freeware, Swiss Eph) — jagannathhora.com (High for engine).

## E. Open-source Vedic libraries (High for licence/source)
- PyJHora (AGPL-3.0) — https://github.com/naturalstupid/PyJHora · https://pypi.org/project/PyJHora/
- VedAstro (MIT code; bundles Swiss Eph) — https://github.com/VedAstro/VedAstro.Python · https://vedastro.org/
- astronomy-engine (MIT) — https://github.com/cosinekitty/astronomy
- Open-source panchang methodology — https://github.com/surendrajat/panchang/blob/main/docs/METHODOLOGY.md

## F. Numerology (Medium)
- Pythagorean vs Chaldean letter tables — https://numerologycalc.org/blog/pythagorean-vs-chaldean-numerology ·
  https://swarnsiddhi.com/blog/chaldean-numerology-table · https://mynumyra.com/blog/numerology-letter-values-chart/
  (Chaldean 1–8, no 9; corroborated across sources.)

## G. Computer vision / palmistry (Medium)
- MediaPipe Hand Landmarker (21 keypoints, Apache-2.0) — https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker
- Palmistry line-detection research (needs custom model + K-means) — https://github.com/yeonsumia/palmistry ·
  "A Contactless Palmprint Imaging System Design Using Mediapipe Hands" (ResearchGate).
- OpenCV (Apache-2.0, 4.x).

## H. Scripture datasets / copyright (Medium)
- Sanskrit source = public domain; translations = copyrighted. GRETIL (Göttingen, academic per-edition) —
  gretil.sub.uni-goettingen.de · IIT-Kanpur Gita Supersite · CC0 verse compilations (HuggingFace/Kaggle) ·
  Bhagavad Gita APIs (bhagavadgita.io / vedicscriptures).

## I. AI provider/cost (High — first-party config)
- OpenRouter model default `google/gemma-3-27b-it` (`config/aiModels.ts`); pricing config-driven
  (`config/aiPricing.ts`); per-feature cost registry `modules/admin/aiFeatureCost.ts`.

## J. ASTRO-CP0 additions (2026-12-02)
- **Drik Panchang day-panchang** (output comparison, OBSERVED, accessed 2026-12-02):
  `https://www.drikpanchang.com/panchang/day-panchang.html?date=15/01/2024&geoname-id=1261481` — near-exact
  match (see `02` §3a). Historical-date request (14/01/1975) returned a **reCAPTCHA** → not bypassed (blocker).
- **swisseph-wasm** (Swiss Ephemeris 2.10.03 WASM port, AGPL-3.0) — used as an isolated dev/CI reference only
  (`benchmarks/prod/compare-prod.mts`); npm `swisseph-wasm`.
- **Deterministic interpretation (CP0-D):** Phaladeepika (ch.15 house-judgment, ch.24 planet-in-house) —
  classical rule method; `github.com/nikul-patel/lara-astro` (open-source classically-grounded report + PDF);
  Brihat Parashara Hora Shastra (BPHS); karakas/significators (steer.coach/karakas-significators). High–Medium.
- **Production benchmark:** `benchmarks/prod/` runs the real `backend/src/modules/gemstone/*` functions via
  `tsx`; golden snapshot `prod/golden.json`. First-party, High.

## Evidence-quality notes
- Secondary ayanamsa tables disagree by ~10–20″ among themselves; **the §05 first-party Swiss-Eph run is the
  authoritative figure** used in conclusions. Competitor engine attributions are documented/observed, NOT
  proven internals — per master-prompt rule, identical output ≠ identical implementation.
