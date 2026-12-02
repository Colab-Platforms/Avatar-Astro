/**
 * PRODUCTION-CODE benchmark + regression gate (ASTRO-CP0-B).
 *
 * Unlike ../run.mjs (which reproduces formulas), this imports the ACTUAL production functions from
 * backend/src/modules/gemstone/* via tsx, so it protects against real production-code regressions.
 * No Swiss Ephemeris, no external deps → portable CI gate. Paths are repo-relative (no machine paths).
 *
 * Run from the backend workspace so tsx + astronomy-engine resolve:
 *   cd backend && npx tsx ../docs/research/astrology-engine/benchmarks/prod/run-prod.mts
 * Optional: set GOLDEN_UPDATE=1 to (re)write golden.json after an intended calc change.
 *
 * Exit code: 0 = all checks pass; 1 = regression vs golden or a failed invariant.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

// Production modules (relative to this file → repo/backend/src/...). tsx resolves .js → .ts.
import { computeBirthChart, computePlanets, lahiriAyanamsa, tropicalAscendant } from "../../../../../backend/src/modules/gemstone/chart.engine.js";
import { nakshatraOf, vimshottari } from "../../../../../backend/src/modules/gemstone/analysis.js";
import { koota } from "../../../../../backend/src/modules/gemstone/ashtakoota.js";
import { limbsAt } from "../../../../../backend/src/modules/gemstone/panchang.js";
import { resolveLocalInstant } from "../../../../../backend/src/modules/gemstone/birth.time.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const profilesPath = path.join(here, "..", "profiles.json");
const goldenPath = path.join(here, "golden.json");
const { profiles } = JSON.parse(readFileSync(profilesPath, "utf8")) as { profiles: any[] };

// Fixed reference "now" so Vimshottari dasha is deterministic in the golden snapshot.
const NOW = new Date("2026-01-01T00:00:00Z");
// Fixed partner Moon longitude so Ashtakoota is deterministic.
const PARTNER_MOON = 100.0;

const r6 = (n: number) => Math.round(n * 1e6) / 1e6;
const PLANETS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"] as const;

type Row = Record<string, any>;
const rows: Row[] = [];
const invariants: { id: string; check: string; ok: boolean; detail: string }[] = [];
const addInv = (id: string, check: string, ok: boolean, detail = "") => invariants.push({ id, check, ok, detail });

for (const p of profiles) {
  const [y, mo, d] = p.date.split("-").map(Number);
  const [h, mi] = p.time.split(":").map(Number);
  let utc: Date, offsetMinutes: number;
  try {
    const res = resolveLocalInstant({ year: y, month: mo, day: d, hour: h, minute: mi }, p.tz);
    utc = res.utc; offsetMinutes = res.offsetMinutes;
  } catch (e) {
    rows.push({ id: p.id, resolved: "REJECTED: " + (e as Error).message });
    // P07 is intentionally a near-DST case; a rejection OR a resolve are both acceptable, just record it.
    continue;
  }

  let chart: ReturnType<typeof computeBirthChart> | null = null;
  try { chart = computeBirthChart(utc, p.lat, p.lon); }
  catch (e) { rows.push({ id: p.id, resolvedUtc: utc.toISOString(), chartError: (e as Error).message }); continue; }

  const planets: Row = {};
  for (const name of PLANETS) {
    const pos = chart.planets[name as keyof typeof chart.planets];
    const nk = nakshatraOf(pos.longitude);
    planets[name] = { lon: r6(pos.longitude), sign: pos.sign, deg: r6(pos.degreeInSign), nak: nk.name, pada: nk.pada };
  }
  const ascNk = nakshatraOf(chart.ascendant.longitude);
  const limbs = limbsAt(utc);
  const dasha = vimshottari(chart.planets.Moon.longitude, utc, NOW);
  const k = koota(chart.planets.Moon.longitude, PARTNER_MOON);

  rows.push({
    id: p.id,
    resolvedUtc: utc.toISOString(),
    offsetMinutes,
    ayanamsa: r6(chart.ayanamsa),
    ascendant: { lon: r6(chart.ascendant.longitude), sign: chart.ascendant.sign, deg: r6(chart.ascendant.degreeInSign), nak: ascNk.name, pada: ascNk.pada },
    planets,
    tithi: limbs.tithiNumber,
    paksha: limbs.paksha,
    moonNakshatra: planets.Moon.nak,
    moonPada: planets.Moon.pada,
    dasha: dasha ? { maha: dasha.mahadasha.lord, antar: dasha.antardasha.lord, mahaStart: dasha.mahadasha.start } : null,
    ashtakootaTotal: k.total,
  });

  // ---- invariants / boundary classification ----
  // Every planet longitude in [0,360); sign index consistent with longitude.
  for (const name of PLANETS) {
    const pl = planets[name];
    const okRange = pl.lon >= 0 && pl.lon < 360;
    addInv(p.id, `${name} lon in [0,360)`, okRange, String(pl.lon));
    const expectSign = ["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"][Math.floor(pl.lon / 30)];
    addInv(p.id, `${name} sign matches longitude`, pl.sign === expectSign, `${pl.sign} vs ${expectSign}`);
    // Boundary flag: within 0.5° of a sign edge or a pada edge (3°20' grid). Informational, always "ok".
    const nearSign = pl.deg < 0.5 || pl.deg > 29.5;
    if (nearSign) addInv(p.id, `${name} NEAR sign boundary (deg ${pl.deg})`, true, "boundary-case");
  }
  addInv(p.id, "tithi in 1..30", limbs.tithiNumber >= 1 && limbs.tithiNumber <= 30, String(limbs.tithiNumber));
  addInv(p.id, "ascendant sign present", !!chart.ascendant.sign, chart.ascendant.sign);
}

// ---- timezone / historical offset checks (known values) ----
const offOf = (id: string) => rows.find((x) => x.id === id)?.offsetMinutes;
addInv("P01", "India IST offset = +330", offOf("P01-delhi-noon") === 330, String(offOf("P01-delhi-noon")));
addInv("P04", "Kolkata 1942 DST offset = +390 (IST+1h)", offOf("P04-kolkata-presdst-1942") === 390, String(offOf("P04-kolkata-presdst-1942")));
addInv("P06", "London BST offset = +60", offOf("P06-london-bst") === 60, String(offOf("P06-london-bst")));
addInv("P08", "New York EST offset = -300", offOf("P08-nyc-est") === -300, String(offOf("P08-nyc-est")));

// ---- golden regression gate ----
const comparable = rows.filter((x) => !x.resolved && !x.chartError);
let regression: string[] = [];
if (!existsSync(goldenPath) || process.env.GOLDEN_UPDATE === "1") {
  writeFileSync(goldenPath, JSON.stringify(rows, null, 2));
  console.log(`[golden] wrote ${goldenPath} (${comparable.length} comparable profiles)`);
} else {
  const golden: Row[] = JSON.parse(readFileSync(goldenPath, "utf8"));
  const EPS = 1e-6;
  const walk = (a: any, b: any, pth: string) => {
    if (typeof a === "number" && typeof b === "number") { if (Math.abs(a - b) > EPS) regression.push(`${pth}: ${b} → ${a}`); return; }
    if (a && b && typeof a === "object") { for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a?.[key], b?.[key], `${pth}.${key}`); return; }
    if (a !== b) regression.push(`${pth}: ${JSON.stringify(b)} → ${JSON.stringify(a)}`);
  };
  const byId = new Map(golden.map((g) => [g.id, g]));
  for (const row of rows) walk(row, byId.get(row.id), row.id);
}

writeFileSync(path.join(here, "prod-results.json"), JSON.stringify({ generatedAt: new Date().toISOString(), referenceNow: NOW.toISOString(), partnerMoon: PARTNER_MOON, rows }, null, 2));

// ---- report ----
const skipped = rows.filter((x) => x.resolved || x.chartError);
const failedInv = invariants.filter((i) => !i.ok);
console.log(`\nProfiles: ${rows.length} total, ${comparable.length} comparable, ${skipped.length} skipped.`);
for (const s of skipped) console.log(`  skipped ${s.id}: ${s.resolved || s.chartError}`);
console.log(`Invariants: ${invariants.length - failedInv.length}/${invariants.length} passed.`);
for (const f of failedInv) console.log(`  FAIL ${f.id}: ${f.check} (${f.detail})`);
if (regression.length) { console.log(`\nREGRESSION vs golden (${regression.length}):`); for (const r of regression.slice(0, 40)) console.log("  " + r); }
else console.log("No regression vs golden.");

const failCount = failedInv.length + regression.length;
console.log(failCount === 0 ? "\nPASS" : `\nFAIL (${failCount} issues)`);
process.exit(failCount === 0 ? 0 : 1);
