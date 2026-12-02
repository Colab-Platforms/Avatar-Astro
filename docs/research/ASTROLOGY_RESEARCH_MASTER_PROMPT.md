# MyBhagya — Astrology Calculation Engine Research, Reverse Engineering & Technical Architecture

## 1. Role and objective

Act as a senior software architect, astronomical computation researcher, Vedic astrology systems researcher, reverse-engineering specialist and technical product analyst.

Use the installed Reverse Engineer Anything (REA) skill, deep research skills, codebase exploration skills, browser research capabilities and other relevant available tools.

Before starting, discover and read the instructions of the relevant installed skills. Do not simply claim to have used a skill without actually invoking or following it.

Your objective is to research how established astrology platforms calculate and generate astrology-related results, compare their approaches with our existing MyBhagya implementation, and determine how we can build an accurate, reliable, calculation-driven astrology platform with minimal unnecessary AI dependency.

We do not want an LLM performing calculations that can be performed using established astronomical libraries, mathematical formulas, deterministic algorithms, traditional rule engines or verified knowledge databases.

AI should be retained only where it provides genuine additional value.

This is a research, reverse-engineering, feasibility assessment and architecture-planning task.

Do not begin production implementation without my explicit approval.

---

## 2. Understand the existing MyBhagya project

First, thoroughly explore the existing repository.

Understand the actual architecture, frontend, backend, database, AI pipelines, calculation logic, external API integrations, feature implementations and dependencies.

Our existing architecture includes:

- React and Vite frontend.
- Express and TypeScript backend.
- Prisma ORM.
- Neon PostgreSQL database.
- Vercel frontend deployment.
- Render backend deployment.
- Existing AI integrations.
- Wallet and coin-based billing.
- Astrologer consultation infrastructure.

Verify these details against the repository rather than blindly assuming them.

Read relevant existing documentation, implementation plans, audit reports, package manifests, Python dependencies if present, configuration files and feature-specific source files.

Do not expose or copy secrets from environment files into research artifacts.

Do not modify the existing payment, wallet, authentication, chat or consultation architecture.

---

## 3. Existing features to investigate

Perform individual research and reverse engineering for all 15 existing MyBhagya features.

### Astrology and prediction tools

1. Tarot Prediction
2. Daily Horoscope
3. Janma Kundali
4. Love Compatibility
5. Hasta Rekha — Palmistry
6. Ratna Jyotish — Lucky Gemstone
7. Namank Jyotish — Lucky Name
8. Baby Name Jyotish
9. Lucky Vehicle Number
10. Muhurat Finder

### Spiritual and guidance tools

1. Know Your Karma
2. Divya Margdarshak
3. Karma Sankhya
4. Bhavishya Marg
5. Divya Shloka

Do not assume the feature's functionality from its name alone.

Inspect its actual frontend, input fields, backend implementation, prompts, calculation methods and generated outputs.

Understand what each feature currently promises to the user before researching alternatives.

---

## 4. Phase A — Audit the current implementation

For every feature, trace the complete execution flow:

Frontend input → API endpoint → input validation → calculation or AI pipeline → response transformation → database storage → final report.

Identify:

- Relevant frontend and backend files.
- API endpoints.
- Input parameters.
- Existing calculation functions.
- Mathematical formulas.
- Hardcoded values.
- Traditional astrology rules.
- External APIs.
- Existing astronomical libraries.
- AI providers and models.
- AI prompts.
- Structured response schemas.
- Database dependencies.
- Error handling and fallback behavior.
- Caching.
- Wallet and tool billing integration.

Determine whether the current implementation is:

- Fully deterministic.
- Partially deterministic.
- Fully AI-generated.
- External API-driven.
- Hardcoded or template-based.
- A hybrid of multiple approaches.

Identify situations where AI is being asked to calculate, infer or invent information that should instead be computed deterministically.

Pay particular attention to:

- Planetary degrees.
- Rashi.
- Lagna.
- Nakshatra.
- Pada.
- House placements.
- Panchang.
- Compatibility scores.
- Dasha periods.
- Numerology scores.
- Muhurat dates and timings.
- Gemstone recommendations.
- Scripture references.
- Palm-line detection.

Do not recommend replacing an existing implementation until you understand how it works and whether it is already correct.

Provide exact repository file paths and function names as evidence.

---

## 5. Phase B — Competitor research and reverse engineering

Use REA and research skills to investigate established astrology platforms, software, APIs and open-source projects.

Research relevant platforms including, but not limited to:

- AstroSage
- Drik Panchang
- AstroTalk
- AstroYogi
- AstroSeek
- Astro.com / Astrodienst
- ClickAstro
- Prokerala Astrology
- Vedic Rishi
- AstrologyAPI
- Jagannatha Hora
- PyJHora
- Other technically relevant astrology platforms discovered during research

Do not limit research to this list.

Select competitors based on their relevance to each individual MyBhagya feature.

### Reverse-engineering methodology

Use publicly accessible information and authorized interfaces, including:

- Official technical documentation.
- Public developer documentation.
- Public API documentation.
- Publicly accessible source code.
- Open-source repositories.
- Published research papers.
- Publicly documented algorithms.
- Public browser behavior.
- Network requests from ordinary authorized interactions where permitted.
- Public JavaScript bundles where inspection is permitted.
- Publicly available calculation examples.
- Public input/output comparisons.
- Published astrology calculation conventions.
- Technical discussions and developer references.

Do not bypass authentication, access controls, paywalls, rate limits or anti-bot protections.

Do not access private APIs without authorization.

Do not copy proprietary source code, copyrighted report content or restricted datasets.

The purpose is to understand observable behavior, mathematical methods, documented conventions and independently implementable algorithms.

### For every competitor feature, determine

1. What inputs are required?
2. What calculations are performed?
3. What structured results are produced?
4. What astronomical data is used?
5. What traditional astrology system is followed?
6. Is there evidence of Swiss Ephemeris usage?
7. Is there evidence of another astronomical engine?
8. Are calculations performed locally, server-side or through an external API?
9. Are outputs deterministic?
10. Is AI involved, and if so, where?
11. Are interpretations generated from templates, rule databases or language models?
12. How are planetary transitions and event timings calculated?
13. What calculation conventions are used?
14. What can we independently reproduce?
15. What remains unknown?

### Evidence classification

Classify every significant finding as:

- CONFIRMED — supported by official documentation or inspectable source code.
- OBSERVED — directly observed through public behavior or output.
- INFERRED — supported by experimental comparisons but not confirmed internally.
- UNKNOWN — insufficient evidence.

Never claim that a competitor uses Swiss Ephemeris merely because its output resembles Swiss Ephemeris.

Identical astronomical outputs do not prove identical internal implementation.

Include URLs, source references, access dates and confidence levels.

---

## 6. Phase C — Astronomical library research

Conduct detailed research into existing astronomical and astrology calculation libraries.

Evaluate at least the following candidates:

### Astronomical calculation engines

- Swiss Ephemeris
- PySwissEph / pyswisseph
- Other maintained Swiss Ephemeris Python bindings
- Swiss Ephemeris Node.js bindings
- Swiss Ephemeris WebAssembly implementations
- Skyfield
- Astronomy Engine
- Astropy
- PyEphem
- NASA JPL planetary ephemerides
- Other relevant astronomical calculation engines discovered during research

### Vedic astrology libraries and implementations

- PyJHora
- Drik Panchang-related open-source implementations
- Open-source Vedic astrology calculation libraries
- Panchang calculation libraries
- Kundali generation libraries
- Vimshottari Dasha implementations
- Ashtakoota compatibility implementations
- Divisional chart calculation libraries
- Muhurat calculation implementations

### Supporting libraries

- timezonefinder
- zoneinfo
- tzdata
- Geopy
- Astral
- NumPy
- SciPy
- OpenCV
- MediaPipe
- Pillow
- Relevant numerology libraries
- Relevant Sanskrit and scripture-processing tools

Discover additional libraries where appropriate.

Do not assume every listed library is maintained, accurate or suitable for production.

### For every library, research

- Official documentation.
- Repository and package registry.
- Supported programming languages.
- Latest stable release.
- Maintenance activity.
- Supported calculation methods.
- Accuracy and known limitations.
- Supported date ranges.
- Astronomical data requirements.
- Vedic astrology support.
- Sidereal and tropical support.
- Ayanamsa support.
- Planetary position calculations.
- Ascendant and house calculations.
- Rahu and Ketu calculations.
- Sunrise and sunset.
- Transit calculations.
- Panchang support.
- Dasha support.
- Divisional chart support.
- Performance.
- Thread safety and concurrency considerations.
- Offline functionality.
- External API dependency.
- Deployment complexity.
- Operating system compatibility.
- Commercial usage rights.
- Licence obligations.
- Subscription or one-time licence cost.
- Transitive dependency licences.
- Integration compatibility with our existing backend.

Read the actual official documentation and licence terms.

Do not rely solely on package descriptions or AI-generated summaries.

### Swiss Ephemeris deep dive

Specifically investigate:

- How Swiss Ephemeris works.
- Its astronomical data sources.
- Ephemeris files and their requirements.
- Available calculation functions.
- Julian Day conversion.
- UTC and UT handling.
- Lahiri Ayanamsa.
- Sidereal longitude calculations.
- Mean versus true lunar nodes.
- Ascendant calculations.
- House systems.
- Retrograde motion.
- Planetary speeds.
- Sunrise and sunset conventions.
- Ephemeris fallback behavior.
- Python bindings.
- Node.js bindings.
- WebAssembly alternatives.
- Global configuration and concurrency safety.
- Professional licensing.
- AGPL obligations.
- Whether wrapper libraries have separate licensing requirements.

Determine which MyBhagya features can be powered directly by Swiss Ephemeris and which require additional astrology-specific algorithms.

Do not confuse an astronomical ephemeris engine with a complete Vedic astrology interpretation engine.

---

## 7. Phase D — Feature-specific calculation research

Research every MyBhagya feature individually.

### 7.1 Janma Kundali

Investigate how established platforms calculate:

- Birthplace coordinates.
- Historical timezone and daylight-saving offsets.
- Julian Day.
- Planetary longitudes.
- Lahiri Ayanamsa.
- Sidereal zodiac.
- Ascendant and Lagna.
- Chandra Rashi.
- Surya Rashi.
- Nakshatra and Pada.
- Rahu and Ketu.
- Retrograde planets.
- House placements.
- House lordships.
- Rashi chart.
- Navamsa chart.
- Other divisional charts.
- Vimshottari Mahadasha.
- Antardasha.
- Dasha balance at birth.
- Yogas.
- Doshas.
- Shadbala.
- Ashtakavarga.
- Birth Panchang.

Determine which calculations can use existing libraries and which require custom traditional rules.

Identify the exact mathematical formulas, dependencies and calculation conventions.

### 7.2 Daily Horoscope

Research how platforms produce daily horoscope reports.

Determine whether they use:

- Generic zodiac-based content.
- Prewritten horoscope databases.
- Current planetary transits.
- Moon sign-based predictions.
- Natal chart-based predictions.
- Dasha and Antardasha.
- Daily Panchang.
- Astrologer-authored rules.
- AI-generated interpretation.

Propose both generic daily horoscope and personalized daily horoscope architectures.

### 7.3 Love Compatibility

Research:

- Ashtakoota Guna Milan.
- Varna.
- Vashya.
- Tara.
- Yoni.
- Graha Maitri.
- Gana.
- Bhakoot.
- Nadi.
- Manglik compatibility.
- Traditional exception and cancellation rules.
- Navamsa-based compatibility.
- Other regional matching systems.

Identify verified lookup tables and mathematical rules.

Determine how to calculate the complete 36-point score without AI.

Document variations between traditional schools rather than forcing every platform to produce identical results.

### 7.4 Hasta Rekha — Palmistry

Investigate how digital palmistry platforms analyze hand images.

Research:

- Hand detection.
- Hand orientation.
- Palm segmentation.
- Finger landmarks.
- Palm proportions.
- Hand-shape classification.
- Heart line detection.
- Head line detection.
- Life line detection.
- Fate line detection.
- Mount identification.
- Image quality validation.
- Confidence scoring.

Evaluate OpenCV, MediaPipe, segmentation models and relevant open-source research.

Determine whether an existing model can reliably identify palm lines or whether custom training data is required.

Distinguish actual image measurements from traditional palmistry interpretation.

Do not assume MediaPipe can directly identify palmistry lines.

### 7.5 Ratna Jyotish — Lucky Gemstone

Research traditional gemstone recommendation methodologies based on:

- Ascendant.
- Ascendant lord.
- House lordships.
- Functional benefic and malefic planets.
- Planetary dignity.
- Planetary strength.
- Mahadasha.
- Antardasha.
- Traditional contraindications.
- Gemstone-to-planet associations.

Determine whether a deterministic rule engine can replace AI recommendations.

Identify conflicting gemstone recommendation traditions and the need for expert review.

### 7.6 Namank Jyotish — Lucky Name

Research:

- Chaldean numerology.
- Pythagorean numerology.
- Indian numerology conventions.
- Birth number.
- Destiny number.
- Name number.
- Compound number.
- Number compatibility.
- Alternative spelling generation.
- Indian-language transliteration.

Identify the exact formulas and letter-value mappings.

Determine how to generate alternative name spellings without inventing numerical results.

### 7.7 Baby Name Jyotish

Research:

- Birth Nakshatra.
- Pada-specific naming syllables.
- Traditional naming conventions.
- Sanskrit and Indian-language name datasets.
- Name meanings.
- Gender and language classification.
- Numerology-based name filtering.

Identify reliable and commercially usable name datasets.

Determine how to avoid AI-generated incorrect name meanings.

### 7.8 Lucky Vehicle Number

Research:

- Vehicle registration numerology.
- Digit reduction.
- Compound numbers.
- Birth and destiny number compatibility.
- Whether registration letters are included.
- Whether regional registration prefixes are included.
- Alternative vehicle number recommendations.

Document different calculation conventions.

Propose a transparent deterministic calculation engine.

### 7.9 Muhurat Finder

Conduct extensive research into traditional Muhurat calculations.

Investigate:

- Tithi.
- Paksha.
- Nakshatra.
- Yoga.
- Karana.
- Vara.
- Sunrise and sunset.
- Hindu calendar months.
- Amanta and Purnimanta systems.
- Rahu Kalam.
- Gulika Kalam.
- Yamaganda.
- Abhijit Muhurat.
- Durmuhurta.
- Choghadiya.
- Hora.
- Tara Bala.
- Chandra Bala.
- Lagna periods.
- Event-specific auspicious and inauspicious combinations.

Research different rule sets for:

- Marriage.
- Property purchase.
- Vehicle purchase.
- Griha Pravesh.
- Business opening.
- Travel.
- Engagement.
- Naming ceremonies.
- Other events currently supported by MyBhagya.

Determine how exact start and end times are computed.

Research numerical root-finding and planetary transition algorithms.

Propose a deterministic event-specific filtering and ranking engine.

### 7.10 Tarot Prediction

Research:

- Traditional 78-card Tarot deck.
- Major and Minor Arcana.
- Upright and reversed meanings.
- Different Tarot spreads.
- Random card selection.
- Card relationships.
- Category-specific interpretations.

Determine whether Tarot card selection and report generation can be implemented using a structured knowledge database and deterministic templates.

AI may optionally personalize interpretations but must never change the selected cards.

### 7.11 Know Your Karma

Inspect the existing feature's intended functionality.

Research whether its current results can be generated using:

- Daily Panchang.
- Traditional spiritual associations.
- Curated philosophical teachings.
- Reflection questions.
- Daily action suggestions.
- Structured spiritual knowledge.

Determine which elements can be calculated and which are subjective guidance.

Do not present karma as a scientifically measurable quantity.

### 7.12 Divya Margdarshak

Research grounded AI guidance architectures.

Investigate:

- Retrieval-Augmented Generation.
- Verified spiritual knowledge databases.
- Scripture retrieval.
- Birth chart context.
- Current planetary transit context.
- User-specific conversational guidance.
- PostgreSQL pgvector.
- Alternative retrieval methods.
- Citation and source verification.
- Hallucination prevention.

Determine which parts genuinely require AI and which should use deterministic retrieval or calculation.

### 7.13 Karma Sankhya

Inspect the current scoring methodology.

Research whether there is an established traditional calculation method supporting the existing feature.

If no established method exists, explicitly report that.

Determine whether a transparent numerology-based or self-reflection scoring system would be more appropriate.

Do not invent a formula and present it as an ancient or established calculation.

### 7.14 Bhavishya Marg

Research:

- Birth Panchang versus current Panchang.
- Natal chart versus current planetary transits.
- Mahadasha and Antardasha.
- Planetary relationships.
- Upcoming transit events.
- Traditional timing and interpretation methods.

Determine which elements can be generated deterministically and which require traditional interpretive rules.

### 7.15 Divya Shloka

Research verified sources of:

- Bhagavad Gita.
- Upanishads.
- Ramayana.
- Mahabharata.
- Yoga Sutras.
- Stotras.
- Other relevant spiritual literature.

Investigate:

- Original Sanskrit text.
- Transliteration.
- Chapter and verse references.
- Verified translations.
- Theme-based classification.
- Scripture retrieval.
- Dataset availability.
- Copyright and commercial usage rights.

Determine how to prevent AI from generating nonexistent verses or incorrect references.

---

## 8. Phase E — Experimental reverse engineering and accuracy benchmarking

Do not stop at theoretical research.

Where technically and legally possible, conduct controlled experiments.

Create a standardized set of test birth profiles using synthetic data.

Include:

- Multiple Indian cities.
- International birthplaces.
- Different historical dates.
- Locations with daylight-saving time.
- Birth times close to midnight.
- Birth times close to sunrise.
- Planetary sign boundaries.
- Nakshatra boundaries.
- Pada boundaries.
- Tithi transitions.
- Retrograde periods.
- Different latitude and longitude ranges.

Use the same inputs across:

1. Existing MyBhagya implementation.
2. Relevant competitor platforms.
3. Swiss Ephemeris.
4. Other candidate calculation libraries.
5. Independently implemented reference formulas where appropriate.

Record actual outputs.

Compare:

- Planetary degrees.
- Rashi.
- Ascendant.
- House placements.
- Nakshatra.
- Pada.
- Panchang elements.
- Dasha dates.
- Compatibility scores.
- Muhurat timings.
- Numerology values.

Before comparing results, align calculation conventions wherever possible.

Account for:

- Ayanamsa.
- Mean versus true lunar nodes.
- House systems.
- Timezone data.
- Sunrise definitions.
- Calendar conventions.
- Dasha year-length conventions.
- Rounding.
- Regional astrology traditions.

Investigate discrepancies instead of assuming one platform is automatically correct.

Use independent astronomical references to validate astronomical calculations where possible.

Do not treat competitor agreement as scientific validation of astrological predictions.

### Benchmark reporting

For every experiment, record:

- Input.
- Calculation settings.
- MyBhagya output.
- Competitor output.
- Library output.
- Numerical difference.
- Possible reason for the difference.
- Confidence level.
- Recommended calculation convention.
- Source or reproduction instructions.

Do not fabricate experimental results.

If a platform cannot be accessed, mark the experiment as unavailable and explain why.

---

## 9. Phase F — AI dependency elimination analysis

Create a feature-wise analysis showing where AI can be removed.

Classify each component into one of the following categories:

### Category A — Deterministic mathematical calculation

Examples:

- Planetary longitude.
- Nakshatra.
- Numerology.
- Compatibility scores.
- Dasha dates.
- Panchang timings.

AI must not perform these calculations.

### Category B — Traditional rule engine

Examples:

- Gemstone selection.
- Yoga and Dosha identification.
- Muhurat filtering.
- Compatibility exceptions.

Use documented and versioned traditional rules.

### Category C — Knowledge retrieval

Examples:

- Tarot card meanings.
- Baby name meanings.
- Scripture references.
- Spiritual teachings.

Use verified knowledge databases.

### Category D — Computer vision

Examples:

- Hand detection.
- Palm segmentation.
- Palm-line detection.

Use appropriate image-processing algorithms or trained models.

### Category E — AI-assisted interpretation

Examples:

- Personalized report explanations.
- Conversational spiritual guidance.
- Natural-language summaries.
- Translation and presentation.

Use AI only after supplying verified structured results.

For every feature, determine:

- Current AI dependency.
- Whether AI can be eliminated completely.
- Whether AI can be reduced.
- Whether AI remains necessary.
- Proposed replacement.
- Expected accuracy improvement.
- Expected API cost reduction.
- Development complexity.
- Remaining limitations.

Do not provide invented cost-reduction percentages.

Use actual token usage and pricing where available, or clearly state the assumptions behind estimates.

---

## 10. Phase G — Architecture alternatives

Evaluate multiple implementation architectures before recommending one.

### Option 1 — Existing TypeScript backend only

Use compatible Node.js libraries, native bindings or WebAssembly implementations.

Evaluate whether all required astronomical and Vedic calculations can be supported without introducing Python.

### Option 2 — Dedicated Python astrology service

Evaluate:

- Python.
- FastAPI.
- Swiss Ephemeris.
- Supporting astronomy libraries.
- Custom Vedic astrology rules.
- Internal API communication with the existing Express backend.

### Option 3 — Permissively licensed open-source engine

Evaluate Skyfield, Astronomy Engine and other permissively licensed libraries combined with independently implemented Vedic astrology rules.

### Option 4 — Third-party astrology API

Evaluate relevant commercial astrology APIs.

Research:

- Available features.
- Calculation accuracy.
- Pricing.
- Rate limits.
- Data privacy.
- Vendor lock-in.
- Availability.
- Long-term operational costs.

### Option 5 — Hybrid architecture

Evaluate combining self-hosted calculations, verified traditional rule engines, knowledge databases, selected external services and AI interpretation.

### Compare all architectures on

- Astronomical accuracy.
- Vedic astrology coverage.
- Commercial licensing.
- Development effort.
- Hosting cost.
- Maintenance complexity.
- Performance.
- Scalability.
- Data privacy.
- Offline capabilities.
- Vendor lock-in.
- Existing codebase compatibility.
- Long-term extensibility.
- Reliability.
- AI dependency.

Recommend the most suitable architecture for MyBhagya.

Do not automatically choose Python or Swiss Ephemeris without completing the comparison.

---

## 11. Phase H — Commercial licensing and financial feasibility

MyBhagya is intended to be a commercial astrology platform.

Investigate the licensing implications of every recommended library, dataset and external service.

Pay particular attention to:

- Swiss Ephemeris professional licence.
- Swiss Ephemeris AGPL licence.
- Python wrapper licences.
- PyJHora AGPL obligations.
- Node.js binding licences.
- Transitive dependencies.
- Ephemeris data redistribution rights.
- Scripture translation copyright.
- Tarot artwork copyright.
- Baby name dataset usage rights.
- Computer vision model and training dataset licences.

Determine whether each component can legally be used in a proprietary commercial application.

Research current official pricing and licence terms.

Separate:

- One-time licence costs.
- Recurring subscription costs.
- Hosting costs.
- External API costs.
- AI inference costs.
- Data acquisition costs.
- Expert validation costs.
- Maintenance costs.

Provide alternatives where a commercial licence or restrictive open-source licence creates a problem.

Do not assume that placing an AGPL component in a separate microservice automatically resolves its licensing obligations.

Flag issues requiring professional legal review.

---

## 12. Phase I — Proposed calculation standards

Based on research, propose a standardized calculation configuration for MyBhagya.

Include:

- Astronomical engine.
- Ephemeris version.
- Sidereal or tropical zodiac.
- Ayanamsa.
- House system.
- Rahu/Ketu convention.
- Historical timezone handling.
- Geographic coordinate handling.
- Sunrise and sunset conventions.
- Panchang conventions.
- Hindu calendar conventions.
- Dasha year-length convention.
- Numerical precision.
- Rounding rules.
- Numerology system.
- Compatibility rule version.
- Muhurat rule version.

Explain the reason for each recommendation.

Identify decisions that require confirmation from a qualified Vedic astrologer.

The engine should return calculation metadata so results can be reproduced and audited.

No silent fallback to AI-generated calculations should be permitted.

---

## 13. Phase J — Proof of concept

If sufficient evidence has been collected, create isolated experimental proofs of concept.

These must not replace or modify production feature implementations.

Potential proofs of concept:

1. Planetary position calculator.
2. Janma Kundali calculation.
3. Panchang calculator.
4. Nakshatra and Pada calculator.
5. Ashtakoota compatibility calculator.
6. Chaldean numerology calculator.
7. Muhurat time-window calculator.

Use a separate research or sandbox directory.

For each proof of concept:

- Document the dependencies.
- Explain the calculation.
- Provide reproducible test inputs.
- Record actual outputs.
- Compare with available references.
- Document discrepancies.
- Measure execution time where useful.
- Identify limitations.

Do not install new production dependencies or change production package manifests.

Do not use paid APIs or purchase licences without approval.

Do not access or modify the production database.

---

## 14. Required research deliverables

Create a dedicated research directory in the repository:

docs/research/astrology-engine/

Produce the following artifacts.

### 01_CURRENT_IMPLEMENTATION_AUDIT.md

Complete audit of all 15 existing MyBhagya features with repository references, calculation flows, AI dependencies and identified gaps.

### 02_COMPETITOR_REVERSE_ENGINEERING.md

Competitor-by-competitor and feature-by-feature research.

Include evidence classification, observed behavior, confirmed methodologies and unknowns.

### 03_LIBRARY_AND_API_RESEARCH.md

Detailed comparison of astronomical libraries, Vedic astrology libraries, numerology tools, computer vision tools and commercial APIs.

### 04_FEATURE_CALCULATION_SPECIFICATIONS.md

Detailed calculation requirements for every feature, including formulas, algorithms, lookup tables, input schemas, output schemas and traditional rule dependencies.

### 05_ACCURACY_BENCHMARKS.md

Actual experimental results, test cases, discrepancies, calculation settings and reproduction instructions.

### 06_AI_DEPENDENCY_ANALYSIS.md

Feature-wise analysis of where AI can be eliminated, reduced or retained.

### 07_LICENSING_AND_COST_ANALYSIS.md

Commercial licensing obligations, current official costs, deployment costs and alternatives.

### 08_RECOMMENDED_ARCHITECTURE.md

Recommended system architecture, service boundaries, technology stack, API contracts, data flow, caching and integration with existing MyBhagya infrastructure.

### 09_IMPLEMENTATION_ROADMAP.md

A checkpoint-based implementation plan with dependencies, acceptance criteria, regression tests and rollout strategy.

### 10_RESEARCH_SOURCES.md

Complete source references, official documentation links, repositories, package registries, access dates and evidence confidence.

### 00_EXECUTIVE_SUMMARY.md

A consolidated management-level summary explaining:

- How MyBhagya currently works.
- How competitors appear to work.
- Confirmed competitor calculation methods.
- Which libraries are most suitable.
- Which features can eliminate AI.
- Which features should retain AI.
- Recommended architecture.
- Estimated implementation effort.
- Licensing and financial considerations.
- Key risks.
- Decisions required before implementation.

Create a machine-readable benchmark dataset where useful.

---

## 15. Mandatory final feature comparison matrix

Include a consolidated table covering all 15 features with the following columns:

- Feature name.
- Current MyBhagya implementation.
- Current calculation method.
- Current AI usage.
- Relevant competitors.
- Competitor calculation method.
- Evidence confidence.
- Recommended library.
- Required custom algorithms.
- Required knowledge datasets.
- Proposed AI usage.
- Commercial licence considerations.
- Implementation complexity.
- Dependencies.
- Recommended implementation priority.

Do not leave important conclusions scattered across separate documents without a consolidated comparison.

---

## 16. Implementation roadmap requirements

Propose a phased migration strategy that prioritizes shared calculation dependencies.

Determine whether Janma Kundali, Panchang and the astronomical calculation foundation should be implemented first.

Identify which features can reuse the same calculated birth profile.

Avoid independently recalculating or duplicating astrology logic across features.

Include:

- Shared calculation engine.
- Shared Vedic rule engine.
- Shared numerology engine.
- Shared knowledge database.
- Calculation result versioning.
- Structured AI interpretation.
- Error handling.
- Automated reference tests.
- Existing wallet and tool billing compatibility.
- Existing frontend compatibility.
- Feature-by-feature migration.
- Rollback strategy.

Preserve the existing MyBhagya visual theme and user experience unless a change is explicitly approved.

---

## 17. Strict execution boundaries

During this research checkpoint:

- Do not rewrite existing features.
- Do not modify production application code.
- Do not change the existing database schema.
- Do not run Prisma db push against Neon.
- Do not repair historical Prisma migrations.
- Do not modify payment or Razorpay integration.
- Do not modify wallet or coin billing logic.
- Do not modify authentication or astrologer consultation functionality.
- Do not deploy.
- Do not commit or push without approval.
- Do not expose credentials.
- Do not purchase subscriptions or licences.
- Do not introduce proprietary competitor code.
- Do not fabricate research findings.
- Do not present unverified inferences as confirmed facts.

Use isolated local experiments only.

If a research capability or REA skill is unavailable, explicitly report that limitation and use legitimate alternative research methods.

---

## 18. Execution instructions

Begin by:

1. Discovering and loading relevant available skills.
2. Exploring the existing MyBhagya repository.
3. Creating a research task tracker.
4. Auditing all existing features.
5. Identifying relevant competitors for each feature.
6. Performing deep technical research.
7. Using REA for permitted behavioral and implementation analysis.
8. Reading official library documentation.
9. Conducting reproducible experiments.
10. Comparing architecture alternatives.
11. Producing all required research artifacts.

Maintain a task tracker with completed, pending and blocked research activities.

If context limits are approached, write a detailed handoff document containing completed findings, sources, experiments and remaining tasks so another coding agent can resume without repeating work.

Do not stop after merely producing a proposed research plan.

Execute the research and produce the requested deliverables.

After completion, provide a final report with:

- Major findings.
- Confirmed versus inferred competitor methodologies.
- Existing MyBhagya implementation gaps.
- Recommended libraries and architecture.
- Features that can operate without AI.
- Actual benchmark results.
- Commercial licensing requirements.
- Research artifacts created.
- Remaining uncertainties.
- Decisions requiring my approval.

Stop after the research checkpoint.

Wait for my explicit approval before beginning implementation.
