# 08 — Recommended Architecture (Phases G + I)

Decision is grounded in the benchmark (§05: astronomy-engine ≤0.6′ vs Swiss Eph), licensing (§07: MIT vs
AGPL), and the fact that MyBhagya's current engine already embodies the right pattern (§01).

---

## 1. Architecture options compared

| Criterion | **Opt 1: TS-only (keep astronomy-engine)** | Opt 2: Python + Swiss Eph service | Opt 3: Permissive OSS (Skyfield/astronomy-engine) + own Vedic rules | Opt 4: 3rd-party API | **Opt 5: Hybrid (recommended)** |
|-----------|----|----|----|----|----|
| Astronomical accuracy | ≤0.6′ (proven) | reference (±arcsec) | ≤arcsec | vendor | ≤0.6′ prod, Swiss-Eph as CI ref |
| Vedic coverage | needs TS rule build-out | PyJHora-scale available (AGPL) | build own | vendor-dependent | build own TS rules, PyJHora as spec |
| Licensing | **MIT, clean** | AGPL/CHF 700 | MIT/BSD | commercial terms | **MIT prod; AGPL only in dev/CI** |
| Dev effort | low (extend existing) | high (new service+infra) | medium | low | **low–medium** |
| Hosting cost | **$0 extra** (in-process) | new service on Render | $0 extra | recurring per-call | **$0 extra** |
| Maintenance | one language/stack | 2 stacks, IPC | one stack | vendor SLA | one stack |
| Performance | in-process, fast | network hop | in-process | network+quota | in-process |
| Data privacy | birth data stays in infra | stays (self-host) | stays | **leaves infra** | **stays in infra** |
| Offline capable | yes | yes | yes | no | yes |
| Vendor lock-in | none | none | none | **high** | none |
| Existing-codebase fit | **native (already this)** | adds Python/FastAPI | native | wrapper | **native** |
| AI dependency | low | low | low | vendor | low |

## 2. Recommendation: **Option 5 — Hybrid, TS-first, no new runtime**

Keep the current stack and *consolidate* it into clean shared engines. Introduce **no Python service** and
**no production Swiss Ephemeris** — the benchmark shows neither is needed for accuracy, and both add cost,
licensing risk, or operational surface. Use Swiss Ephemeris strictly as an **offline validation reference**.

```
                         ┌──────────────────────────────────────────────┐
  Express/TS backend     │  Shared Calculation Core (astronomy-engine)  │
  (existing, Render)     │  • BirthProfile service (compute once, cache)│
                         │  • positions, ascendant, houses, vargas       │
                         │  • Panchang, Vimshottari                      │
                         └───────────────┬──────────────────────────────┘
      ┌────────────────────┬─────────────┼─────────────────┬───────────────────┐
      ▼                    ▼             ▼                 ▼                   ▼
 Vedic Rule Engine   Numerology Eng.  Knowledge DB     CV module (palm)   Panchang/Muhurat
 (dignity, yogas,    (Chaldean/Pyth., (tarot meanings, (optional, dormant)(rules + search)
  gemstone, ashta-    deterministic)   scripture, names,
  koota, manglik)                      gemstone catalog)
      └────────────────────┴─────────────┬─────────────────┴───────────────────┘
                                         ▼
                   AI Interpretation Layer (OpenRouter)  ── STRICT CONTRACT ──
                   receives VERIFIED structured data only; validates output fields;
                   never originates placements/scores/dates/verses/cards; no mock fallback.
                                         ▼
                   Existing wallet/tool-billing, auth, chat, consultation (UNCHANGED)
```

### Key design rules
1. **One BirthProfile, computed once, reused** by every chart feature (kundali, compat, gemstone, baby-name,
   vehicle context, bhavishya). Eliminates duplicate/divergent recomputation.
2. **Result metadata on every output:** `{engine, engineVersion, ayanamsaModel, ayanamsaDeg, nodeType,
   houseSystem, frame:"geocentric", dashaYearDays, computedAtUtc}` — reproducible & auditable (master §12).
3. **No silent fallback to AI calculation.** If a deterministic value can't be computed, return a typed
   "not calculated" (the code already does this well), never an AI guess.
4. **AI contract = Tarot/Horoscope pattern** everywhere: structured validation, no invented fallback.
5. **Swiss Ephemeris in CI only** — a scheduled job re-runs `benchmarks/compare.mjs` and fails if any planet
   drifts > a set threshold (e.g. 2′) from Swiss-Eph, catching regressions without shipping AGPL code.

## 3. Proposed calculation standard (Phase I → feeds §09 + astrologer sign-off 🔬)

| Setting | Recommended default | Rationale |
|---------|--------------------|-----------|
| Zodiac | Sidereal (Nirayana) | Vedic standard |
| Ayanamsa | **Lahiri**; default ICRC-aligned anchor (23.85306°) and opt-in alternative SWEph reference anchor (23.857092°), surfaced in Kundali method and report metadata | Both use the MyBhagya precession model. See sample agreement and limits in §05 B2. |
| Ayanamsa nutation | add true (mean+Δψ) as an option; keep mean as default | matches Swiss-Eph "true Chitrapaksha" users if desired |
| House system | Whole sign (default) | Parashari standard; could add others later |
| Rahu/Ketu | **Mean** default, **True** optional (labelled) | both are legitimate conventions (§02) 🔬 |
| Frame | **Geocentric** (default); topocentric optional | matches Drik national standard (§05 B4) 🔬 |
| Timezone | IANA/ICU, DST-gap reject, overlap→earliest | already correct (§05 B5) |
| Panchang | Amanta + Chaitradi VS; Drik tithi (ayanamsa-invariant) | already implemented; documented |
| Dasha | Vimshottari, 365.25-day year | document; expose in metadata 🔬 |
| Precision / rounding | full double internally; round only for display; store raw longitudes | reproducibility |

## 4. Integration with existing infrastructure (UNCHANGED)
Wallet/coin tool-billing, Razorpay, auth, astrologer chat/consultation, Prisma/Neon schema, frontend theme —
**all untouched.** New engines sit behind the same route/tool-billing wrappers already in use. Migration is
*internal refactor + coverage*, not a rewrite, so existing wallet/billing/tests continue to apply.

## 5. Why NOT the other options
- **Python+Swiss Eph (Opt 2):** no accuracy need (§05), adds a second runtime + IPC + AGPL/CHF 700, more ops.
- **3rd-party API (Opt 4):** recurring cost, birth-data leaves infra, vendor lock-in, no accuracy gain.
- **Full Swiss-Eph in TS prod:** AGPL (open-source the backend) or CHF 700 — unjustified when MIT engine meets
  the bar. Revisit only if exact Swiss-Eph parity becomes a hard product requirement.
