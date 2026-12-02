# 07 — Licensing & Cost Analysis (Phase H)

MyBhagya is a **commercial, proprietary SaaS**. This governs every dependency. Evidence class: CONFIRMED
(official licence text / package metadata) unless noted. **Not legal advice — items marked ⚖️ need
qualified legal review.** Access date 2026-12-02.

---

## 1. Calculation engines & astrology libraries

| Component | Licence | Commercial-proprietary SaaS OK? | Cost | Verdict |
|-----------|---------|-------------------------------|------|---------|
| **astronomy-engine** (current) | **MIT** | ✅ Yes, cleanly | Free | **KEEP.** No obligations beyond attribution. |
| **Swiss Ephemeris** (any binding: `sweph`, `swisseph-wasm`, `pyswisseph`) | **AGPL-3.0 OR CHF 700 pro** | AGPL ❌ (would force open-sourcing the backend); Pro ✅ | **CHF 700 one-time** (99-yr, no royalties, covers server/SaaS) | **Reference only** in dev/CI (internal, non-distributed → AGPL not triggered). Production use ⇒ **buy the CHF 700 pro licence**. ⚖️ |
| **PyJHora** | **AGPL-3.0** | ❌ for code reuse | Free | **Spec/validation reference only.** Do NOT copy code; re-implement rules independently. |
| **VedAstro** | **MIT** code, but **bundles Swiss Eph (AGPL)** | Code ✅; bundled ephemeris ❌ | Free | MIT algorithms reusable; the Swiss-Eph it ships still carries AGPL if distributed. ⚖️ |
| Skyfield / Astropy / PyEphem | MIT / BSD / LGPL | ✅ | Free | Permissive; only relevant if a Python service is adopted (not recommended, §08). |

**AGPL microservice caveat (master prompt §11).** Isolating Swiss Ephemeris in a separate internal
microservice does **not** automatically cure AGPL: §13's network clause reaches software "users interact
with remotely through a computer network." Whether an *internal-only* calc service (users never interact
with it directly) escapes copyleft is a genuine legal grey area. **Do not rely on the microservice boundary
— either buy the pro licence or keep Swiss Eph out of production.** ⚖️

**Bottom line (engines):** the current **MIT astronomy-engine fully satisfies accuracy (§05) with zero
licensing risk**, so the clean, cheap, compliant path is to keep it and treat Swiss Ephemeris as a paid
*option* (CHF 700) only if exact Swiss-Eph output parity ever becomes a product requirement.

## 2. Knowledge datasets

| Dataset | Licence reality | Action |
|---------|-----------------|--------|
| **Scripture — Sanskrit source verses** | **Public domain** | ✅ Use freely. |
| **Scripture — translations/commentaries** | **Copyrighted per author** (modern translations are NOT free) | Use **public-domain translations** (e.g. Telang/SBE, Edwin Arnold) or **licence** a modern one; or GRETIL per-edition academic licences (non-commercial — check each). ⚖️ Never AI-generate verses/translations. |
| **Tarot — card meanings** | Ideas/meanings not copyrightable | ✅ Author our own meaning DB. |
| **Tarot — Rider-Waite-Smith artwork** | **US public domain** (pub. 1909); some modern decks/reissues copyrighted | Use RWS public-domain scans or commission original art. ⚖️ verify the exact image source. |
| **Baby-name datasets (name + meaning + gender + language)** | Highly variable; many scraped sets are unlicensed | **Acquire a licensed/clean dataset or build one.** Current frontend dataset provenance must be verified. ⚖️ |
| **Numerology letter tables** | Not copyrightable (facts/method) | ✅ Implement Chaldean/Pythagorean tables directly. |
| **Panchang/Muhurta rule lists** | Methods not copyrightable; specific text compilations may be | ✅ Rules are ours (already documented with sources). |
| **CV palm datasets / models** | Per-dataset/model licences (many research-only/non-commercial) | ⚖️ Verify any dataset/model licence before commercial training/use. MediaPipe & OpenCV cores are Apache-2.0 (✅). |

## 3. Runtime / operational costs

| Cost bucket | Current reality | Notes |
|-------------|-----------------|-------|
| **Ephemeris compute** | **$0** (astronomy-engine runs in-process on existing Render backend) | No data files, no extra service, no native build. |
| **AI inference** | OpenRouter, default **`google/gemma-3-27b-it`** (a low-cost small model); per-feature cost already tracked (`modules/admin/aiFeatureCost.ts`, `config/aiPricing.ts`) and billed to wallet | Prices are config-driven (`AI_PRICING_JSON`) / OpenRouter catalogue — **no invented numbers here.** Pull actual per-feature token usage from the admin cost registry for a real figure. |
| **Swiss Eph (if adopted)** | CHF 700 one-time (pro) + optional `.se1` data files (free download, ~90 MB) | Only if production parity required. |
| **External astrology API (if adopted)** | recurring per-call subscription (Prokerala/AstrologyAPI) | Rejected as primary (§03 D): recurring cost + privacy + lock-in for no accuracy gain. |
| **Scripture/name dataset licensing** | one-time or subscription per dataset | Budget per §2. ⚖️ |
| **CV model (palmistry)** | training/compute + possible dataset licence; or $0 if education-only | Dormant feature; decide scope first (§04). |
| **Expert validation** | astrologer review time (gemstone conflicts, ayanamsa/node defaults, varga rules) | Real but modest; needed for §12 sign-offs. |

**On "AI cost reduction %":** the master prompt forbids invented percentages. The honest statement:
features where AI currently does *calculation* (sun-sign "compatibility percentage" in `chatgptService`,
the 402-mock chart interpretation) can be replaced by deterministic output at **the per-call token cost of
those specific operations** — pull the exact number from the admin cost registry before quoting a figure.
The **primary** benefit of removing AI from those paths is **correctness/consistency/auditability**, not
cost (the model used is already cheap).

## 4. Decisions needing approval / legal review (⚖️)
1. Swiss Ephemeris in production? If yes → **buy CHF 700 pro licence** (do not ship AGPL). Default
   recommendation: **no** (keep MIT astronomy-engine).
2. Scripture translation licensing (public-domain vs licensed modern translation).
3. Baby-name dataset acquisition/licence; verify current frontend dataset provenance.
4. Tarot artwork source (public-domain RWS vs commissioned).
5. Palmistry: education-only vs CV investment (and any dataset/model licence).
6. Confirm no AGPL code (PyJHora/VedAstro-bundled-Swiss-Eph) ever enters the distributed product.
