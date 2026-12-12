/**
 * ASTRO-CP1 — PRODUCTION-CODE regression gate.
 *
 * Imports the ACTUAL production functions from backend/src/modules/gemstone/* via tsx (not copied formulas)
 * and asserts them against a committed golden snapshot. **This is the portable CI gate: no Swiss Ephemeris,
 * no external deps, no database, no credentials.** Paths are repo-relative (no machine-specific paths).
 *
 * Run from the backend workspace (so tsx + astronomy-engine resolve):
 *   cd backend && npx tsx ../docs/research/astrology-engine/benchmarks/prod/run-prod.mts
 *   # After an INTENDED calc/profile change, re-snapshot explicitly:
 *   cd backend && GOLDEN_UPDATE=1 npx tsx ../docs/research/astrology-engine/benchmarks/prod/run-prod.mts
 *
 * Exit 0 only when: profile manifest is valid (no missing/unexpected/duplicate); every profile resolves as
 * expected (no unexpected skip, no calc error); all invariants pass; golden exists and matches. Otherwise 1.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { computeBirthChart, lahiriAyanamsa } from "../../../../../backend/src/modules/gemstone/chart.engine.js";
import { nakshatraOf, vimshottari, DASHA_ORDER } from "../../../../../backend/src/modules/gemstone/analysis.js";
import { koota } from "../../../../../backend/src/modules/gemstone/ashtakoota.js";
import { limbsAt } from "../../../../../backend/src/modules/gemstone/panchang.js";
import { resolveLocalInstant } from "../../../../../backend/src/modules/gemstone/birth.time.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const profilesPath = path.join(here, "..", "profiles.json");
const goldenPath = path.join(here, "golden.json");

// Expected profile manifest (ASTRO-CP1): the harness FAILS if profiles.json drifts from this set — this is
// how missing / unexpected / duplicate profiles are detected. Update deliberately alongside profiles.json.
const EXPECTED_IDS = [
  "P01-delhi-noon", "P02-mumbai-sunrise", "P03-chennai-midnight", "P04-kolkata-presdst-1942",
  "P05-delhi-pre1955-bombaytime", "P06-london-bst", "P07-london-dst-gap", "P08-nyc-est",
  "P09-sydney-south", "P10-reykjavik-highlat", "P11-varanasi-sankranti", "P12-bengaluru-newmoon",
];

const NOW = new Date("2026-01-01T00:00:00Z"); // fixed → deterministic Vimshottari in the snapshot
const PARTNER_MOON = 100.0;                    // fixed → deterministic Ashtakoota
const r6 = (n: number) => Math.round(n * 1e6) / 1e6;
const PLANETS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"] as const;
const SIGNS = ["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];

const failures: string[] = [];
const fail = (m: string) => failures.push(m);

const { profiles } = JSON.parse(readFileSync(profilesPath, "utf8")) as { profiles: any[] };

// ---- 1. profile manifest validation (missing / unexpected / duplicate) ----
const ids = profiles.map((p) => p.id);
const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
if (dupes.length) fail(`DUPLICATE profile ids: ${[...new Set(dupes)].join(", ")}`);
const missing = EXPECTED_IDS.filter((id) => !ids.includes(id));
const unexpected = ids.filter((id) => !EXPECTED_IDS.includes(id));
if (missing.length) fail(`MISSING expected profiles: ${missing.join(", ")}`);
if (unexpected.length) fail(`UNEXPECTED profiles (not in manifest): ${unexpected.join(", ")}`);

// ---- 2. per-profile compute with expected resolve/reject ----
const rows: any[] = [];
const invariants: { id: string; ok: boolean; check: string; detail?: string }[] = [];
const inv = (id: string, ok: boolean, check: string, detail = "") => invariants.push({ id, ok, check, detail });

for (const p of profiles) {
  const expectReject = p.expect === "reject";
  const [y, mo, d] = p.date.split("-").map(Number);
  const [h, mi] = p.time.split(":").map(Number);

  let utc: Date | null = null, offsetMinutes = 0;
  try {
    const res = resolveLocalInstant({ year: y, month: mo, day: d, hour: h, minute: mi }, p.tz);
    utc = res.utc; offsetMinutes = res.offsetMinutes;
  } catch (e) {
    if (expectReject) { inv(p.id, true, "DST-gap correctly rejected", (e as Error).message); continue; }
    fail(`${p.id}: UNEXPECTED skip — resolveLocalInstant threw: ${(e as Error).message}`);
    continue;
  }
  if (expectReject) { fail(`${p.id}: expected a DST-gap REJECTION but it resolved to ${utc!.toISOString()}`); continue; }

  let chart: ReturnType<typeof computeBirthChart>;
  try { chart = computeBirthChart(utc!, p.lat, p.lon); }
  catch (e) { fail(`${p.id}: computeBirthChart threw: ${(e as Error).message}`); continue; }

  const planets: any = {};
  for (const name of PLANETS) {
    const pos = chart.planets[name as keyof typeof chart.planets];
    const nk = nakshatraOf(pos.longitude);
    planets[name] = { lon: r6(pos.longitude), sign: pos.sign, deg: r6(pos.degreeInSign), nak: nk.name, pada: nk.pada };
    // invariants
    inv(p.id, pos.longitude >= 0 && pos.longitude < 360, `${name} lon in [0,360)`, String(pos.longitude));
    inv(p.id, pos.sign === SIGNS[Math.floor(pos.longitude / 30)], `${name} sign matches longitude`, pos.sign);
    inv(p.id, nk.pada >= 1 && nk.pada <= 4, `${name} pada 1..4`, String(nk.pada));
  }
  const ascNk = nakshatraOf(chart.ascendant.longitude);
  const limbs = limbsAt(utc!);
  const dasha = vimshottari(chart.planets.Moon.longitude, utc!, NOW);
  const k = koota(chart.planets.Moon.longitude, PARTNER_MOON);

  inv(p.id, chart.ascendant.sign === SIGNS[Math.floor(chart.ascendant.longitude / 30)], "ascendant sign matches longitude", chart.ascendant.sign);
  inv(p.id, limbs.tithiNumber >= 1 && limbs.tithiNumber <= 30, "tithi in 1..30", String(limbs.tithiNumber));
  inv(p.id, !dasha || DASHA_ORDER.includes(dasha.mahadasha.lord as any), "dasha maha lord valid", dasha?.mahadasha.lord ?? "null");
  inv(p.id, k.total >= 0 && k.total <= 36, "ashtakoota total 0..36", String(k.total));
  // tz / historical offset boundary checks
  const expectOffset: Record<string, number> = { "P01-delhi-noon": 330, "P04-kolkata-presdst-1942": 390, "P06-london-bst": 60, "P08-nyc-est": -300 };
  if (p.id in expectOffset) inv(p.id, offsetMinutes === expectOffset[p.id], `tz offset = ${expectOffset[p.id]}`, String(offsetMinutes));

  rows.push({
    id: p.id, resolvedUtc: utc!.toISOString(), offsetMinutes, ayanamsa: r6(chart.ayanamsa),
    ascendant: { lon: r6(chart.ascendant.longitude), sign: chart.ascendant.sign, deg: r6(chart.ascendant.degreeInSign), nak: ascNk.name, pada: ascNk.pada },
    planets, tithi: limbs.tithiNumber, paksha: limbs.paksha, moonNakshatra: planets.Moon.nak, moonPada: planets.Moon.pada,
    dasha: dasha ? { maha: dasha.mahadasha.lord, antar: dasha.antardasha.lord, mahaStart: dasha.mahadasha.start } : null,
    ashtakootaTotal: k.total,
  });
}

// ---- 2b. Lahiri anchor guard (independent of golden.json, so a golden refresh can never launder an anchor change) ----
// Mean Lahiri ayanamsa at J2000 must agree with the Swiss Ephemeris SE_SIDM_LAHIRI value (23.857092 deg) within 0.5".
// The corrected engine sits -0.17" from it; the retired ICRC anchor (23.85306 deg) is -14.5" off and fails here.
const LAHIRI_J2000_REF = 23.857092, LAHIRI_J2000_TOL_ARCSEC = 0.5;
const ayanJ2000 = lahiriAyanamsa(new Date("2000-01-01T12:00:00Z"));
const ayanJ2000Err = (ayanJ2000 - LAHIRI_J2000_REF) * 3600;
if (Math.abs(ayanJ2000Err) > LAHIRI_J2000_TOL_ARCSEC) fail(`Lahiri anchor guard: mean ayanamsa at J2000 = ${ayanJ2000.toFixed(6)} deg, ${ayanJ2000Err.toFixed(2)}" from ${LAHIRI_J2000_REF} (tolerance ${LAHIRI_J2000_TOL_ARCSEC}")`);
else console.log(`Lahiri anchor guard: J2000 mean ayanamsa ${ayanJ2000.toFixed(6)} deg (${ayanJ2000Err.toFixed(2)}" vs Swiss reference) OK`);

// ---- 3. golden regression (require golden unless explicit update) ----
const regression: string[] = [];
if (process.env.GOLDEN_UPDATE === "1") {
  writeFileSync(goldenPath, JSON.stringify(rows, null, 2));
  console.log(`[golden] UPDATED ${path.relative(process.cwd(), goldenPath)} (${rows.length} rows) — explicit GOLDEN_UPDATE=1`);
} else if (!existsSync(goldenPath)) {
  fail(`golden snapshot MISSING (${path.relative(process.cwd(), goldenPath)}). Re-run with GOLDEN_UPDATE=1 to create it.`);
} else {
  const golden: any[] = JSON.parse(readFileSync(goldenPath, "utf8"));
  const EPS = 1e-6;
  const walk = (a: any, b: any, pth: string) => {
    if (typeof a === "number" && typeof b === "number") { if (Math.abs(a - b) > EPS) regression.push(`${pth}: ${b} -> ${a}`); return; }
    if (a && b && typeof a === "object") { for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a?.[key], b?.[key], `${pth}.${key}`); return; }
    if (a !== b) regression.push(`${pth}: ${JSON.stringify(b)} -> ${JSON.stringify(a)}`);
  };
  const gById = new Map(golden.map((g) => [g.id, g]));
  const rIds = new Set(rows.map((r) => r.id));
  for (const g of golden) if (!rIds.has(g.id)) regression.push(`row ${g.id} present in golden but MISSING from run`);
  for (const row of rows) { const g = gById.get(row.id); if (!g) regression.push(`row ${row.id} not in golden`); else walk(row, g, row.id); }
  regression.forEach((r) => fail(`regression: ${r}`));
}

writeFileSync(path.join(here, "prod-results.json"), JSON.stringify({ generatedAt: new Date().toISOString(), referenceNow: NOW.toISOString(), partnerMoon: PARTNER_MOON, rows }, null, 2));

// ---- report ----
const failedInv = invariants.filter((i) => !i.ok);
failedInv.forEach((f) => fail(`invariant ${f.id}: ${f.check} (${f.detail})`));
const resolved = rows.length, rejected = profiles.filter((p) => p.expect === "reject").length;
console.log(`Profiles: ${profiles.length} declared | manifest ${EXPECTED_IDS.length} | resolved ${resolved} | expected-reject ${rejected}`);
console.log(`Invariants: ${invariants.length - failedInv.length}/${invariants.length} passed.`);
if (failures.length) { console.log(`\nFAILURES (${failures.length}):`); failures.slice(0, 60).forEach((f) => console.log("  - " + f)); console.log("\nFAIL"); process.exit(1); }
console.log("\nPASS — manifest valid, all profiles resolved/rejected as expected, invariants + golden OK.");
