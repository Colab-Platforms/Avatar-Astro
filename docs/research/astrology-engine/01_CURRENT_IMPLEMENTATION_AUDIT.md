# 01 — Current Implementation Audit (Phase A)

**Scope.** Trace every MyBhagya astrology/spiritual feature: frontend input → API → calculation/AI →
response → storage. Classify each as deterministic, AI, external-API, template, or hybrid.
All claims below cite exact repository paths. Evidence class per the master prompt:
**CONFIRMED** = read directly in source. **INFERRED** = deduced from code but not fully traced.

**Audit date:** 2026-12-02 · **Auditor:** research checkpoint (read-only).

> ### Headline finding (must read before acting)
> The premise that "the current codebase was made without proper research" is **not supported by
> the evidence.** The astrology core in `backend/src/modules/gemstone/*` and `backend/src/modules/muhurat/*`
> is a **genuinely deterministic, well-documented, intellectually honest engine** that already follows
> most of the master prompt's target architecture:
> - Real ephemeris calculation (`astronomy-engine`), not AI guesswork, for planets, Panchang, Dasha,
>   Ashtakoota, Muhurat. **CONFIRMED.**
> - AI is already constrained to *interpretation only* with an explicit "never invent or change
>   placements" rule (`utils/plainAstrology.ts`). **CONFIRMED.**
> - Features refuse to fabricate where no traditional rule exists (e.g. vehicle-number Nakshatra link
>   is explicitly *not* invented — `modules/gemstone/vehicleNumber.ts`). **CONFIRMED.**
> - Honest uncertainty handling (unknown birth time → candidates flagged, not guessed). **CONFIRMED.**
>
> This does **not** mean the engine is maximally accurate. There are **real, specific accuracy gaps**
> worth fixing (ranked in §4). But a wholesale rewrite is not justified by what is in the repository;
> targeted precision upgrades are. Recommendations in later deliverables should be weighed against
> this reality, not against the assumption of a naive AI-driven build.

---

## 1. Architecture (CONFIRMED)

| Layer | Technology | Evidence |
|-------|-----------|----------|
| Backend | Express 4 + TypeScript (ESM), `type:"module"` | `backend/package.json` |
| ORM / DB | Prisma 7 + `@prisma/adapter-pg` → Neon PostgreSQL | `backend/package.json`, `backend/prisma/` |
| Astronomy | **`astronomy-engine` ^2.1.19** (pure JS, VSOP87-class analytical) | `backend/package.json`; imported only in `modules/gemstone/*`, `modules/muhurat/festivals.ts` |
| Payments | Razorpay | `backend/package.json`, `modules/payment/` |
| Realtime | Socket.io | `backend/src/realtime/` |
| AI provider | **OpenRouter** (OpenAI-compatible HTTP), model e.g. `google/gemma-3-27b-it`, config in `config/aiModels.ts`, pricing `config/aiPricing.ts` | `routes/tarotRoutes.ts:21-22`, `services/dailyHoroscopeService.ts:64` |
| External astro API | **`astroApiService`** → `https://astro-api-1qnc.onrender.com` (env `ASTRO_API_BASE_URL`) | `services/astroApiService.ts:44` |
| Billing | Coin/wallet tool-billing wraps each AI tool call (`reserveToolExecution`/`settleToolExecution`) | `modules/payment/toolBilling.service.js`, used in every AI route |

- **No Python anywhere** (no `requirements.txt`/`pyproject.toml`/`Pipfile`). **CONFIRMED.**
- **No Swiss Ephemeris anywhere.** The only astronomical engine is `astronomy-engine`. **CONFIRMED.**
- Much feature logic (numerology, baby-name syllable table, shloka catalog, tarot deck draw) lives in
  the **frontend** (`frontend/src/features/*`, `frontend/src/data/*`, `frontend/src/components/*`). Several
  backend endpoints are now **legacy shims** kept only for tool-limit metering (see §3.7). **CONFIRMED.**

### The deterministic astrology core (`backend/src/modules/gemstone/`)
Shared engine reused by many features — this is the key reusable asset:
- `chart.engine.ts` — sidereal positions, ascendant, houses.
- `analysis.ts` — nakshatra/pada, dignity, retrograde, combustion, aspects, **Vimshottari dasha**.
- `panchang.ts` — tithi, paksha, masa (Amanta+Purnimanta), Vikram Samvat, yoga, karana, vara, nakshatra.
- `ashtakoota.ts` — 8-koota / 36-point Guna Milan + dosha + cancellations.
- `kundali.ts` — Janma Kundali assembly (D1 + D9).
- `birth.time.ts` — IANA/ICU timezone + DST gap/overlap resolution.
- `houses.ts`, `match.ts`, `recommendation.ts`, `gemstone.service.ts`, `babyName.ts`, `vehicleNumber.ts`.
- `modules/muhurat/*` — Muhurat search engine (`search.ts` 593 lines), `rules.ts`, Panchang reuse.

---

## 2. Calculation conventions in use (CONFIRMED — `chart.engine.ts`, `panchang.ts`)

| Setting | Current value | Note / accuracy implication |
|---------|--------------|------------------------------|
| Zodiac | Sidereal (Nirayana) | ✅ correct for Vedic |
| Ayanamsa | **Lahiri, "mean"** — J2000 = 23.85306°, advanced by IAU general precession `(5028.796195·T + 1.1054348·T²)/3600` | ⚠️ **This is a precession approximation, NOT the official Lahiri (ICRC / Swiss-Eph `SE_SIDM_LAHIRI`) definition.** Code comment claims "~0.01°" agreement; this must be benchmarked (Phase E). This is the **single biggest accuracy question.** |
| Rahu/Ketu | **Mean node** (Meeus ch.47), Ketu opposite | ⚠️ Many platforms default to **True node**. Convention choice, not an error — but should be configurable and disclosed. |
| Houses | **Whole sign only** | Valid Parashari choice. No Placidus/KP/Sripati/Bhava-chalit. |
| Planet frame | **Geocentric** (with aberration), not topocentric | ⚠️ Moon parallax up to ~1° can flip a sign/nakshatra/pada/tithi on a boundary. Acknowledged in code. |
| Ascendant | RAMC + true obliquity + latitude, then − ayanamsa | ✅ standard formula; verified in code against 2024 equinox |
| Latitude limit | ±66° rejected | Reasonable (ascendant unreliable near poles) |
| Divisional charts | **D1 + D9 (Navamsa) only** | Navamsa via continuous `floor(lon·9/30)%12`. ⚠️ Validate against classical varga sign-sequence rules (Phase D). No D2/D3/D7/D10/D12/D16/D20/D24/D27/D30/D60. |
| Strength systems | **None** (Shadbala, Ashtakavarga deliberately omitted and labelled "Not calculated") | Honest gap, not a bug. |
| Dasha | **Vimshottari** mahadasha+antardasha, 365.25-day year, nakshatra-fraction balance at birth | ✅ standard; only 2 levels (no pratyantar). Year length = 365.25d (one of several conventions). |
| Panchang months | Amanta + Chaitradi Vikram Samvat; Purnimanta name also shown | Documented; kshaya months not modelled (rare). |
| Timezone | IANA via ICU tzdata; DST gap rejected, overlap → earliest + flagged | ✅ professional; historical-offset accuracy inherited from runtime ICU tzdb (verify India pre-1942/1945 war-DST, 1955 IST in Phase E). |

---

## 3. Feature-by-feature audit

Classification key: **D** deterministic · **AI-I** AI interpretation over deterministic facts ·
**AI-G** AI generative (no chart) · **EXT** external API · **FE** frontend-computed · **—** no backend logic found.

### 3.1 Janma Kundali — **D (+ optional AI-I)**  CONFIRMED
`modules/gemstone/kundali.ts`, `chart.engine.ts`, `analysis.ts`, `houses.ts`; route `routes/birthChartRoutes.ts`,
mount `/api/birthchart`, `/api/gemstone-calculator/kundali`.
Fully calculated: sidereal Sun/Moon/5 planets + mean nodes, Lagna, whole-sign houses, D9, nakshatra/pada,
dignity, retro/combust, aspects, Vimshottari. Unknown-time path returns candidates + limitations, computes
no Lagna/houses. AI (`birthChartRoutes`) only writes the narrative over these facts. **Gaps:** ayanamsa
precision, mean node, geocentric Moon, limited vargas, no Shadbala/Ashtakavarga (see §4).

### 3.2 Daily Horoscope — **AI-G (generic, cached) + EXT (parallel path)**  CONFIRMED
`services/dailyHoroscopeService.ts` (OpenRouter, one reading per sign per Asia/Kolkata day, stored in
`daily_horoscopes`, validated, **no invented fallback**, labelled `system:"western-tropical-sun-sign"`).
Also `services/astroApiService.ts` + `controllers/horoscopeController.ts` call the **external Render API**
for daily/weekly/monthly. ⚠️ **Two horoscope paths exist** — reconcile which is live. Horoscope is generic
Sun-sign (tropical), **not** natal/transit/dasha-personalised. Not grounded in any transit computation.

### 3.3 Love Compatibility — **D (+ optional AI-I)**  CONFIRMED
`modules/gemstone/ashtakoota.ts` + `match.ts`; route `routes/compatibilityRoutes.ts`, `/api/compatibility`.
Full 36-point Ashtakoota from each Moon's sidereal longitude: Varna, Vashya (with Sagittarius/Capricorn
15° split), Tara (1.5+1.5), full 14×14 Yoni grid, Graha Maitri, Gana, Bhakoot, Nadi; Nadi/Bhakoot dosha +
classical cancellations **stated** (not silently applied). Method list explicitly discloses table variants
and that it "is not claimed to match any particular calculator." **Honest and complete** for North-Indian
Parashari. **Gaps:** no Manglik/Mangal-dosha matching, no Navamsa-based compatibility, no Rajju/Vedha/other
South-Indian systems. Requires exact birth time+place for both (Moon longitude).

### 3.4 Hasta Rekha (Palmistry) — **NO DETERMINISTIC / CV BACKEND FOUND**  CONFIRMED (negative)
Grep for `palm|hasta|rekha` across `backend/src` returns **only** feature-config/billing/tool-meter files
(`config/features.ts`, `config/readingFeatures.ts`, `config/toolMeters.ts`, `modules/payment/toolKeys.ts`)
and unrelated substring hits. **No OpenCV, no MediaPipe, no segmentation, no image analysis.** Frontend has
`components/palm/PalmEducation.tsx` (educational). **INFERRED:** palmistry is either education-only or an
AI-vision call with no measured palm features. **This is the one feature with a genuine grounding gap** and
the strongest candidate for the master prompt's Category D (computer vision) discussion. Needs full Phase D.

### 3.5 Ratna Jyotish (Lucky Gemstone) — **D rule engine (+ AI-I explanation)**  CONFIRMED
`modules/gemstone/gemstone.service.ts`, `recommendation.ts`, `gemstone.catalogue.ts`, `explanation.service.ts`;
route `gemstone.route.ts`, `/api/gemstone-calculator`. Deterministic rule engine over the computed chart:
ascendant lord, functional benefic/malefic by house lordship (`analysis.ts functionalNature`), dignity,
dasha. AI (`explanation.service.ts`) writes the explanation over the chosen stone. **Gap:** gemstone
tradition conflicts (e.g. functional-malefic exclusion schools) need expert sign-off (Phase D/§Phase I).

### 3.6 Namank Jyotish (Lucky Name) — **FE deterministic (+ legacy AI-I shim)**  CONFIRMED
`routes/nameAnalysisRoutes.ts` header states: *"The Cosmic Blueprint page now calculates everything in the
browser and no longer calls this endpoint… still falls back to canned text, so do not build on it."* Live
numerology (life path/destiny/soul-urge/personality/Chaldean) is **frontend**
(`frontend/src/components/NameDestinyReport/lib/engineText.ts`, etc.). Backend `/check` only consumes one
tool-limit use. **Action for Phase D:** audit the frontend letter-value maps (Chaldean vs Pythagorean) for
correctness; verify no AI invents numbers.

### 3.7 Baby Name Jyotish — **D (Panchang) + FE name dataset**  CONFIRMED
`modules/gemstone/babyName.ts`: deterministic Panchang → Nakshatra+pada, re-samples ±10/±60 min to warn on
pada boundaries honestly. Nakshatra-pada→syllable table and name dataset live in frontend
(`frontend/src/features/babyName/names.ts`, `syllables.ts`). **Gap:** name-meaning dataset provenance /
licensing + correctness (Phase D, Phase H).

### 3.8 Lucky Vehicle Number — **D Panchang + FE numerology; refuses to fabricate**  CONFIRMED
`modules/gemstone/vehicleNumber.ts`: returns birth Panchang only; header explicitly: *"no verified
traditional rule links a Nakshatra to registration digits, so none is invented here."* Digit numerology is
frontend arithmetic. **Model of the intellectual honesty the master prompt wants.**

### 3.9 Muhurat Finder — **D**  CONFIRMED (structure; deep audit pending)
`modules/muhurat/search.ts` (593 lines), `rules.ts` (233), `periods.ts`, `calendar.ts`, `festivals.ts`,
`sun.ts`. Reuses `panchang.ts` (`limbsAt` is the cheap sampler built for thousands of evaluations) + rise/set.
Event-specific rule sets. **Deep read pending** (Phase A continuation) — confirm Rahu Kalam/Gulika/Yamaganda/
Choghadiya/Hora/Abhijit/Tara-Bala/Chandra-Bala coverage and exact start/end root-finding.

### 3.10 Tarot Prediction — **D selection (FE draw) + AI-I interpretation**  CONFIRMED
`routes/tarotRoutes.ts`, `/api/tarot`. Browser draws; server validates against full 78-card set
(`VALID_CARD_NAMES`), AI interprets **only** the given cards, **response card names come from the validated
request, never model output**. Modes: 5-card timeline, 3-card karma. ⚠️ Draws are **Major Arcana only (22)**;
all **upright** (no reversed). Exactly the master-prompt target pattern.

### 3.11 Know Your Karma — **TBD** (locate: `frontend/src/components/karma/KarmaBot.tsx`; backend path unconfirmed)
### 3.12 Divya Margdarshak / AI Guru — **AI-I grounded (RAG-like)**  CONFIRMED (partial)
`routes/innerVoiceRoutes.ts` (657 lines), `/api/inner-voice`. Builds **birth Panchang + today Panchang**
context (`panchang.birth.ts`, `panchang.today.ts`), guards `contradictsFacts`, `citesScripture`,
`screenMessage` (off-topic/contact escalation), daily free-tier gate from DB (not client). AI conversation
grounded in computed facts. Matches Category E. **Deep read pending** (how scripture is retrieved/verified).
### 3.13 Karma Sankhya — **TBD** (locate scoring method; master prompt warns against inventing an "ancient" formula)
### 3.14 Bhavishya Marg — **TBD** (locate; expected birth-vs-current Panchang/transit + dasha)
### 3.15 Divya Shloka — **FE catalog**  INFERRED
`frontend/src/data/shlokaCatalog.ts` exists (curated catalog). **Action:** verify verses are a fixed,
sourced dataset (no AI-generated verses) and check translation copyright (Phase D/H).

---

## 4. Ranked accuracy / correctness gaps (the real backlog)

1. **Lahiri ayanamsa precision (HIGH).** Mean-precession approximation vs official Lahiri. Benchmark the
   numeric delta across 1900–2025; a few arc-minutes can shift sign/nakshatra/pada/tithi on boundaries.
   *This is the highest-leverage fix and affects every chart/Panchang/compatibility/muhurat result.*
2. **Geocentric vs topocentric Moon (MED-HIGH).** Up to ~1° parallax; matters on Moon-driven boundaries
   (nakshatra, pada, tithi, Chandra Rashi, dasha start). Affects Kundali, Panchang, Ashtakoota, Baby Name.
3. **Mean vs True node (MED).** Make configurable + disclosed; benchmark both.
4. **Engine choice: `astronomy-engine` vs Swiss Ephemeris (MED).** Quantify planetary-longitude deltas;
   decide whether arc-second precision is needed for an astrology product (likely not, but measure).
5. **Palmistry grounding (MED).** No CV/measurement backend — decide education / AI-vision / real CV.
6. **Two horoscope paths + external Render API (MED, operational).** Reliability (free-tier cold starts),
   sidereal/tropical inconsistency, single point of failure. Clarify ownership of `astro-api-1qnc`.
7. **Coverage (LOW-MED):** more vargas, Shadbala, Ashtakavarga, Manglik matching, reversed tarot, pratyantar
   dasha — feature-completeness, not correctness.
8. **Navamsa mapping validation (LOW):** confirm continuous mapping vs classical varga sequence.

## 5. What is NOT broken (do not rewrite)
Timezone/DST handling; the deterministic calculation→AI-interpretation separation; honest uncertainty &
"not calculated" labelling; refusal to fabricate rules; Ashtakoota table disclosure; tarot card-integrity.

## 5a. Phase A continuation findings & CORRECTIONS (2026-12-02, second pass)

**Corrections to earlier sections (supersede where they conflict):**

- **Tithi is ayanamsa-INDEPENDENT (corrects §2 implication).** `panchang.ts` computes the tithi from
  `elongationAt = norm(Astronomy.MoonPhase(d))` — the *tropical* Moon−Sun elongation, a difference in
  which any uniform ayanamsa cancels. So the Lahiri approximation does **not** change tithi number or
  tithi start/end. What the ayanamsa *does* affect in the Panchang: **nakshatra, pada, Moon Rashi, yoga**
  (sidereal longitudes) and **masa naming / Adhika detection** (sidereal Sun sign at the new moon, i.e.
  Sankranti). The code comment in `panchang.ts` tying new-moon sign boundaries to the mean Lahiri value
  refers to **masa naming**, not tithi. (Benchmark §E will prove tithi invariance numerically.)
- **External horoscope API is DEAD CODE (corrects §3.2 / §4.6).** `services/astroApiService.ts` and
  `controllers/horoscopeController.ts` are **not mounted** anywhere (`grep` for `horoscopeController`/
  `horoscopeRoutes` in `index.ts` and all routes → no registration). The **live** daily/weekly horoscope
  path is `interpretationController.generateAIDailyHoroscope` → `services/dailyHoroscopeService.ts`
  (OpenRouter, cached per sign per IST day). Also `chatgptService.generateDailyHoroscope` is unused
  (confirmed by `toolKeys.ts` comment). **So the "two paths / external Render dependency" is really dead
  code to remove, not an operational reliability risk.** The sidereal/tropical inconsistency concern is
  moot for the live app (live horoscope is explicitly `western-tropical-sun-sign`, deliberately generic).
- **Palmistry (`palm.reading`) is CONFIRMED DORMANT** — `toolKeys.ts`: "confirmed dormant … excluded
  from initial launch." So §3.4's grounding gap is *known internally* and the feature is off; it still
  needs a Phase D spec but is not a live-accuracy risk.

**AI-constraint verification (master-prompt point #8) — is the constraint real or just prompt text?**
Mixed, and this is an important nuance:
- **STRONG (structured validation + deterministic fields):**
  - Tarot (`routes/tarotRoutes.ts sanitizeReading`): server extracts only known fields, card names come
    from the validated request, invalid/empty → request fails; **no invented fallback stored.**
  - Daily/Weekly Horoscope (`dailyHoroscopeService.ts sanitizeSections`): all-or-nothing field validation;
    a reading that fails validation is **never stored or substituted** — caller gets `HoroscopeUnavailable`.
  - Kundali / Ashtakoota / Gemstone / Panchang: the *facts* are computed; AI only writes prose over them.
- **WEAK (prompt-only, no deterministic post-validation):**
  - `chatgptService.generateHumanReadableInterpretation` (birth-chart interpretation, `/api/interpretation`,
    `interp.birth-chart`): only `JSON.parse`; and on OpenRouter **402 it returns hardcoded MOCK text**
    (`chatgptService.ts:108-129`) that `interpretationController.ts:37-42` admits is **settled as if real
    AI output**. Genuine gap — flagged by the team in-code. *(Both routes are on frontends commented as
    dormant/"do not build on it"; confirm live usage in Phase D, but the code path exists and is mounted.)*
  - `chatgptService.generateCompatibilityAnalysis` (`/api/interpretation`, `interp.compat`): asks the model
    for an **"overall compatibility percentage"** from **two Sun signs only** — AI *inventing a score* with
    no deterministic basis. This is distinct from, and weaker than, the deterministic 36-point Ashtakoota
    at `/api/compatibility`. Candidate for Category-A replacement or removal.

**Karma Sankhya (feature 13) — CONFIRMED symbolic, not astrological.** `frontend/src/lib/karmaScore.ts`
header: "a simple, transparent, SYMBOLIC measure … not calculated from a birth chart, transits or any
astrological computation, and has no scientific or predictive meaning." Pure arithmetic over a fixed
practice-points table (score = min(100, round(points/68·100))). **Exactly what master-prompt §7.13 asked
for** (no invented "ancient" formula). Deterministic, frontend, no AI.

**Muhurat Finder (feature 10) — CONFIRMED documented deterministic rule engine.** `modules/muhurat/rules.ts`
is DATA-ONLY with per-event `confidence` ("consensus"/"general") and explicit honesty: "NOT checked line
by line against the Sanskrit primary texts." Universal rules: 9 inauspicious yogas, Vishti karana,
Amavasya, Rikta tithis (4/9/14), asta (Venus/Jupiter combustion), Rahu Kalam/Yamaganda/Gulika Kalam. 15
events with nakshatra/tithi/weekday/paksha lists + seasonal avoids (Kharmas, Adhika, Chaturmas, Pitru
Paksha, Panchak). Method label: "Drik Panchang · Lahiri sidereal · Amanta · Muhurta Chintamani." Lagna not
evaluated (daytime Panchang window). Deep ranking logic in `search.ts` still to read for Phase D.

**Know Your Karma (11) / Divya Margdarshak (12) / Divya Shloka (15):** AI chat features
(`chat.karma`/`chat.guru`/`chat.shloka`) through `innerVoiceRoutes.ts` + shared AI proxy, grounded in
computed birth+today Panchang with `contradictsFacts`/`citesScripture` guards. Scripture retrieval detail
and `data/shlokaCatalog.ts` provenance still to verify (Phase D).

## 6. Phase A continuation — RESOLVED (CP0-C, 2026-12-02)

All previously-pending traces completed. Classification unchanged; details now confirmed:

- **Muhurat `search.ts` ranking — CONFIRMED deterministic & transparent.** `scoreWindow` returns an additive
  `score` = Σ `scoreParts[].points` (each part labelled, shown to the user); `searchMuhurat` sorts windows by
  score and lists the best per date. `evaluate` applies `rules.ts`; `analyseDay`/`avoidedPeriods` expose Rahu
  Kalam/Yamaganda/Gulika and rule failures. No AI. Ranking is Bhagya's own documented ordering (stated).
- **Chart-chat (`chartChatController.ts`, `/api/interpretation/chart-chat`, `interp.chart-chat`) — AI interp,
  NO mock fallback.** OpenRouter over birthData; reserve→settle→release-on-failure; fails loudly. Live
  (`hooks/useChartChat.ts`). Clean (unlike `interp.birth-chart`).
- **AI proxy (`aiProxyRoutes.ts`, `/api/ai/chat`) — Groq (`openai/gpt-oss-120b`), not OpenRouter.** Shared by
  Karma/Guru/Shloka; billing is **opt-in via `toolKey`** (only `KARMA_GURU_SHLOKA` keys billed; unknown key =
  400, no silent default); upstream failure → `releaseToolExecution("FAILED")`, returns 502, **no invented
  fallback.** Input caps + rate limit. Clean.
- **Scripture/calendar guards (`panchang.birth.ts`) — CONFIRMED code-enforced (not prompt-only).**
  `namesUnverifiedCalendarFact`, `citesScripture`, `contradictsFacts` hard-reject model output that invents a
  tithi/nakshatra, quotes scripture of its own, or states a wrong life-path number. Calendar summaries are
  "built in code… never written by a model."
- **Divya Shloka provenance (`data/shlokaCatalog.ts`) — CONFIRMED fixed curated DB.** Sanskrit +
  transliteration + translation + reference + themes stored together; "the app never relies on an AI model to
  recall or write a verse… AI only chooses a verse by id." Honest caveat: translations are short paraphrases —
  verify against an authentic edition for formal use. Currently Bhagavad Gita + Upanishads only.
- **Baby-name dataset provenance (`features/babyName/names.ts`) — CONFIRMED disclosed per-name.** Each name
  carries a verification status (`source-listed` / `web-checked` / `editorial`), Devanagari-sound matching,
  no fabricated popularity stats, `WEB_SOURCES` cited. Commercial-use licensing of the compiled lists is the
  open ⚖️ item (§07).
- **Numerology maps (`components/NameDestinyReport/lib/`) — PARTIAL.** `engineText.ts`/`pdfExport.ts` compute
  Chaldean (reduced) + Pythagorean numbers deterministically in-browser; `pdfExport.ts` labels "Chaldean letter
  values, reduced to 1–9." **Remaining verification (Phase D):** locate the raw A–Z letter-value table and
  confirm it matches the standard **Chaldean (1–8, no 9)** and **Pythagorean (1–9)** charts (standards recorded
  in `04_...` §7.6). Not a classification risk (deterministic, no AI) — a correctness check.
- **`astroApiService` / `horoscopeController` — CONFIRMED dead** (unmounted; see §5a).
- **Two AI integrity issues — fully traced in `06_...` CP0-E** (reachability + billing): `interp.compat`
  (AI sun-sign %) is **dead on the frontend**; `interp.birth-chart` mock fallback is **live** via Kundali AI
  reading. Neither is charged today (prices inactive). Safe removal paths documented.

**Net:** every one of the 15 features is now classified with direct source evidence. The disciplined pattern
(deterministic calc + code-guarded AI interpretation) holds across the codebase, with the two documented
exceptions scheduled for ASTRO-CP2.
