# 04 — Feature Calculation Specifications (Phase D)

For each of the 15 features: inputs, the deterministic calculation standard, formulas/tables, traditional
rule dependencies, output, the AI role (if any), and gaps/decisions. Where MyBhagya already implements the
method correctly, the existing file **is** the spec and is cited; the focus is the *canonical standard* and
the *gaps*. Conventions below assume the shared standard in §12 (sidereal, Lahiri, geocentric, whole-sign,
mean node default) unless a feature overrides it.

Legend: ✅ implemented & correct · ➕ extend · ⚠️ fix/decide · 🔬 needs expert sign-off.

---

## Shared foundation (compute ONCE, reuse everywhere)
A single **Birth Profile** object should back every chart feature (kundali, compatibility, gemstone,
baby-name, vehicle, muhurat context, bhavishya):
```
BirthProfile = resolveInstant(date,time,tz) → { utcInstant, ayanamsa,
  planets[9]{sidLon, sign, degInSign, nakshatra, pada, retro, combust, dignity, house},
  ascendant, houses(D1), navamsa(D9), panchang, vimshottari, metadata{engine, ayanamsaModel, nodeType, houseSystem} }
```
Already largely realised by `chart.engine.ts`+`analysis.ts`+`panchang.ts`+`kundali.ts`. **Roadmap item:
formalise one cached BirthProfile service so no feature recomputes positions** (§09).

---

## 7.1 Janma Kundali ✅➕
- **Inputs:** DOB, TOB (optional), birthplace (lat, lon, IANA tz).
- **Method (implemented, `kundali.ts`/`chart.engine.ts`):** apparent geocentric ecliptic-of-date longitudes
  (astronomy-engine) − Lahiri ayanamsa → sidereal; ascendant from RAMC + true obliquity + latitude;
  whole-sign houses; mean nodes; D9 via `floor(lon·9/30)%12`; nakshatra = `floor(lon/(13°20′))`, pada =
  quarter; dignity (exalt/debil/mooltrikona/own/friend/enemy); Vimshottari (120-yr, 365.25-day) from Moon's
  nakshatra fraction; Panchang. Unknown time → candidates + limitations (no Lagna/houses).
- **Formulas of record:** ayanamsa = `23.85306 + (5028.796195·T + 1.1054348·T²)/3600` (T = Julian centuries
  TT). Dasha balance = `(1 − nakFraction)·years(lord)` remaining. Nakshatra span = 360/27 = 13°20′.
- ➕ **Gaps:** other vargas (D2,D3,D7,D10,D12,D16,D24,D30,D60), Shadbala, Ashtakavarga, more dashas
  (pratyantar+), Yogas/Doshas detection, Bhava-chalit. 🔬 Validate D9 mapping vs classical varga sequence
  (movable/fixed/dual start signs) — current continuous mapping must be confirmed equivalent.
- **AI role:** interpretation prose only, over the computed facts (keep; harden validation per §06).

## 7.2 Daily Horoscope ⚠️➕
- **Current:** generic Sun-sign (tropical label), AI-generated, cached once/sign/day (`dailyHoroscopeService.ts`).
- **Canonical options:** (a) *Generic*: curated template DB per sign (no AI needed) **or** AI phrasing over a
  fixed daily theme; (b) *Personalised*: natal Moon sign + current transits + running Vimshottari dasha +
  daily Panchang → templated/AI interpretation.
- ➕ Add a **personalised** variant keyed on the BirthProfile + today's transits (deterministic inputs, AI
  phrasing). ⚠️ Remove dead external `astroApiService` path.

## 7.3 Love Compatibility ✅➕🔬
- **Method (implemented, `ashtakoota.ts`):** 36-pt Guna Milan from both Moon sidereal longitudes — Varna(1),
  Vashya(2, Sgr/Cap split at 15°), Tara(1.5+1.5), Yoni(4, full 14×14 grid), Graha Maitri(5), Gana(6),
  Bhakoot(7), Nadi(8); Nadi/Bhakoot dosha + classical cancellations stated. Requires exact TOB+place both.
- ➕ **Gaps:** **Manglik/Mangal-dosha** matching (Mars in 1/2/4/7/8/12 from Lagna/Moon/Venus + cancellations),
  Navamsa compatibility, Rajju/Vedha (South-Indian). 🔬 Table variants (Vashya/Gana) — already disclosed;
  expert can pick the house default. Keep the honest "not claimed to match any calculator" stance.

## 7.4 Hasta Rekha (Palmistry) ⚠️🔬 (dormant)
- **Reality:** no CV backend; feature dormant. MediaPipe gives 21 **hand landmarks only, not palm lines**.
- **Options (decide — §07/§08):**
  1. **Education-only** (no claim of reading a user's lines). Lowest risk.
  2. **Deterministic hand metrics:** MediaPipe landmarks → hand-shape class, finger ratios, mount regions
     (measurable) + traditional interpretation DB. Honest about what is measured vs interpreted.
  3. **Full line detection:** custom-trained principal-line segmentation (heart/head/life/fate) + K-means
     classification on a labelled palm dataset (significant effort; dataset licence ⚖️).
- **Rule:** never claim measurement the CV didn't produce; separate *measured* from *interpreted* (master §7.4).

## 7.5 Ratna Jyotish (Gemstone) ✅🔬
- **Method (implemented, `gemstone.service.ts`/`recommendation.ts`):** rule engine over BirthProfile —
  ascendant lord, functional benefic/malefic by house lordship (`functionalNature`), dignity, running dasha
  → recommended stone from planet↔gem table (`gemstone.catalogue.ts`). AI writes explanation.
- 🔬 **Gaps/decisions:** gemstone schools conflict (functional-malefic exclusion, life-stone vs dasha-stone,
  contraindications). Pick a documented, versioned ruleset with astrologer sign-off; expose which school.

## 7.6 Namank Jyotish (Numerology) ✅⚠️
- **Method:** fixed letter→value tables. **Pythagorean** 1–9 alphabetical; **Chaldean** 1–8 by sound (no 9:
  A/I/J/Q/Y=1, B/K/R=2, C/G/L/S=3, D/M/T=4, E/H/N/X=5, U/V/W=6, O/Z=7, F/P=8). Numbers: life-path = reduced
  DOB digit-sum; destiny/expression = name value; soul-urge = vowels; personality = consonants; compound =
  pre-reduction. All **deterministic**.
- ⚠️ **Action:** audit the **frontend** tables (`NameDestinyReport/lib`) against these standards; ensure AI
  never computes a number (currently a legacy canned-fallback backend route exists — keep it off).

## 7.7 Baby Name Jyotish ✅➕
- **Method (implemented, `babyName.ts`):** BirthProfile Panchang → Nakshatra+pada → **syllable table**
  (frontend) → filter a **name dataset** by starting syllable (+ gender/language/meaning). Honest ±10/±60-min
  pada-boundary window.
- ➕ **Gaps:** licensed, correct **name+meaning dataset** (⚖️ §07); avoid AI-invented meanings (fixed DB only).

## 7.8 Lucky Vehicle Number ✅
- **Method (implemented, `vehicleNumber.ts` + FE):** registration-digit numerology (digit reduction, compound,
  birth/destiny compatibility) — plain arithmetic. **Correctly refuses to invent a Nakshatra→digit rule.**
  Panchang returned only as birth-profile context. Keep; document the chosen numerology convention.

## 7.9 Muhurat Finder ✅➕
- **Method (implemented, `muhurat/rules.ts`+`search.ts`):** Panchang limbs (`limbsAt`) sampled over a window;
  per-event rule sets (nakshatra best/good, tithi allowed/avoid, weekday, paksha) + universal avoids (9 yogas,
  Vishti karana, Amavasya, Rikta tithis, asta of Venus/Jupiter) + Rahu Kalam/Yamaganda/Gulika from sunrise/
  sunset; seasonal avoids (Kharmas, Adhika, Chaturmas, Pitru Paksha, Panchak). Per-event `confidence` +
  honest sourcing. **Start/end** via boundary search on the limb crossings.
- ➕ **Gaps (read `search.ts` to confirm/extend):** Choghadiya, Hora, Abhijit Muhurat, Durmuhurta, Tara Bala,
  Chandra Bala, lagna-based windows; direction-based Dishashool is partly present. Lagna not evaluated (noted).

## 7.10 Tarot Prediction ✅➕
- **Method (implemented, `tarotRoutes.ts`):** browser RNG draw from the deck; server validates against the
  full 78-card set; AI interprets **only** the validated cards; card identities come from the request, never
  the model. Modes: 5-card timeline, 3-card karma.
- ➕ **Gaps:** draws use **Major Arcana only (22)** and **all upright** — add full-78 draw + **reversed**
  meanings (fixed meaning DB). Card *meanings* → knowledge DB (Category C); AI phrasing only.

## 7.11 Know Your Karma ✅ (symbolic) / AI chat
- **Karma Sankhya (`lib/karmaScore.ts`):** explicitly **symbolic** daily-practice score (points/68·100, cap
  100) — **not astrological**, correctly labelled. Keep. **KarmaBot** chat = AI grounded in Panchang/teachings.

## 7.12 Divya Margdarshak (AI Guru) 🔬
- **Method (`innerVoiceRoutes.ts`):** AI chat **grounded** in BirthProfile + today Panchang, with
  `contradictsFacts`/`citesScripture` guards + screening + daily limits.
- 🔬 **Harden:** make it true **RAG** over a verified scripture/teaching DB (pgvector or keyword) with
  **citation verification** (every quote resolves to a real DB row); reject uncited scriptural claims.

## 7.13 Karma Sankhya ✅
- Covered in 7.11 — **no established traditional formula exists; MyBhagya correctly presents it as a
  transparent symbolic score, not an ancient calculation.** Do not fabricate a classical basis. Keep.

## 7.14 Bhavishya Marg ➕
- **Canonical method:** BirthProfile (natal) vs **current transits** + running Mahadasha/Antardasha + daily
  Panchang + upcoming transit events (sign ingresses, Saturn/Jupiter transits, Sade Sati) → deterministic
  event timing; templated/AI interpretation. Deterministic inputs already available from the engine.
- ➕ **Gap:** a transit + dasha **timeline computation** (ingress/retro dates via root-finding on longitudes —
  the Panchang code already does crossing searches). AI phrasing over computed events only.

## 7.15 Divya Shloka 🔬
- **Method:** fixed, sourced **scripture DB** keyed by (text, chapter, verse) with Sanskrit (public domain) +
  transliteration + a licence-cleared translation + theme tags. Retrieval by theme/chart context.
- 🔬 **Rule:** AI may *select & explain*, **never generate verses or references.** Verify every displayed
  verse against the DB. Licence the translations (§07).

---

## CP0-D — Deterministic (non-LLM) interpretation engine

**How established platforms generate detailed reports without LLMs** (OBSERVED/CONFIRMED): they use a
**classical rule + template engine**, not a language model. The canonical method (Parashari/BPHS,
Phaladeepika ch.15 & 24, Jataka Parijata) judges any matter by weighing a fixed set of factors and emitting
pre-authored sentences keyed to them. Open-source confirmation: `nikul-patel/lara-astro` (classically-grounded
PDF life reading); commercial: white-label "prebuilt cited PDF report" catalogs. **No AI is required for a
complete basic report.**

### The engine shape (proposed, independently implementable)
```
BirthProfile (facts) ─▶ Rule tables (versioned data) ─▶ Sentence templates ─▶ Assembly ─▶ [optional AI polish]
```
1. **Facts** come from the deterministic engine (BirthProfile §Shared foundation): each planet's sign, house,
   dignity, retro/combust, nakshatra, conjunctions, aspects; house lords and their placement; karakas;
   running dasha; (later) Shadbala/Ashtakavarga bindus.
2. **Rule tables** (plain versioned JSON/TS data, authored in-house from public-domain classical texts —
   NEVER copied from competitor report prose):
   - `planetInSign[9×12]`, `planetInHouse[9×12]` (the classical ~108 planet-in-house results), `signInHouse`.
   - `houseLordInHouse[12×12]` (Bhavat Bhavam / lord-placement results).
   - `karaka[house]` (fixed significators: Sun=self/father, Jupiter=5th/children, Venus=7th/spouse, …).
   - `aspectResult`, `conjunctionResult`, `dignityModifier` (exalted/own strengthen, debil/combust weaken).
   - `yoga[]`/`dosha[]` detection predicates → named yoga + text (Raja/Dhana/Gaja-Kesari; Kemadruma; Manglik).
   - `dashaLordSignification[9]` combined with the lord's natal house/dignity for timed predictions.
3. **Strength verdict** per house/planet from dignity (+ later Shadbala/Ashtakavarga bindus): Strong /
   Moderate / Needs-care — selects the template variant and ordering.
4. **Templates** are short parameterised strings per factor, assembled into sections (personality, career,
   wealth, relationships, health, timing). **Multilingual = i18n keys** over the same rule output (the app
   already does this, e.g. `GunaMilanPanel` `t("gunaMilan.koota.*")`), so translation is fixed content, not
   AI per-request.
5. **Optional AI layer (Category E)** receives the *complete, verified* structured report and only smooths
   phrasing / personalises tone / translates free-text — it may not add, drop or change any fact, score,
   date or placement (enforced by the same validators as `panchang.birth.ts`).

### Per report-type mapping
| Report | Deterministic basis (no AI) | AI optional |
|--------|----------------------------|-------------|
| Kundali reading | planet-in-sign/house + house-lord + aspects + dignity + yoga/dosha + dasha timing templates | phrasing |
| Daily/personalised horoscope | transit-to-natal triggers + current dasha + Panchang → rule templates | phrasing |
| Compatibility explanation | per-koota notes (already deterministic in `ashtakoota.ts`) + Manglik + dosha-cancel text | phrasing |
| Gemstone | existing rule engine → recommendation + rationale template | phrasing |
| Tarot | card-meaning DB × spread-position templates + simple pair/combination notes | phrasing |
| Bhavishya Marg | dasha + transit event templates | phrasing |
| Yoga/Dosha | detection predicate → named-yoga text | phrasing |

### Recommendation
Build a **versioned rule+template engine** (`interpretation/rules/*.json` + a small renderer) producing a
**complete report with zero AI**; attach the existing OpenRouter/Groq layer as an *optional* phrasing/
translation pass behind a flag. This removes AI from the *factual* report path entirely while keeping its
genuine value (fluency, localisation). Content must be **authored in-house** from public-domain classical
sources; **do not copy competitor report text** (copyright + §17). This is scheduled as **ASTRO-CP7**.

## Cross-feature decisions for the calculation standard (→ §12)
- Kundali reports the selected Lahiri anchor in `method.ayanamsaMode`. The ICRC-aligned default is
  23.85306° at J2000 and the optional SWEph reference is 23.857092°. Both use the documented precession formula.
- Node default (mean, current) + optional true. 🔬
- Geocentric Moon default (matches Drik national standard); topocentric optional. 🔬
- Dasha year length (365.25d sidereal vs 360-savana vs tropical) — document; 🔬.
- Varga sign-sequence rules for D9+ — classical reference + tests. 🔬
