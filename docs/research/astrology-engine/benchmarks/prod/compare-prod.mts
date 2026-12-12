/**
 * PRODUCTION-vs-SWISS-EPHEMERIS reference comparison (ASTRO-CP0-B).
 *
 * Imports the ACTUAL production functions (chart.engine.ts, birth.time.ts) — not copied formulas — and
 * compares them to Swiss Ephemeris. Swiss Ephemeris is kept ISOLATED from production: this script
 * dynamic-imports `swisseph-wasm` from a dev-only location and SKIPS cleanly (exit 0) if it is not present,
 * so it never becomes a production or CI-gate dependency. Paths are repo-relative (no machine paths).
 *
 * Run (reference step, dev only):
 *   # one-time, in a throwaway sandbox dir OUTSIDE the repo:
 *   #   npm init -y && npm install swisseph-wasm
 *   cd backend && SWISSEPH_WASM="<abs path to that sandbox>/node_modules/swisseph-wasm/src/swisseph.js" \
 *     npx tsx ../docs/research/astrology-engine/benchmarks/prod/compare-prod.mts
 *
 * Component tolerances (arcmin) express "acceptable convention/ephemeris spread", NOT a regression gate
 * (the portable gate is run-prod.mts vs golden.json).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { computeBirthChart, lahiriAyanamsa, lahiriAyanamsaTrue } from "../../../../../backend/src/modules/gemstone/chart.engine.js";
import { resolveLocalInstant } from "../../../../../backend/src/modules/gemstone/birth.time.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const { profiles } = JSON.parse(readFileSync(path.join(here, "..", "profiles.json"), "utf8")) as { profiles: any[] };

// Swiss Eph is optional + isolated. Resolve from $SWISSEPH_WASM or the bare specifier; skip if absent.
let SwissEph: any = null;
try {
  const spec = process.env.SWISSEPH_WASM ? pathToFileURL(process.env.SWISSEPH_WASM).href : "swisseph-wasm";
  SwissEph = (await import(spec)).default;
} catch (e) { console.log("[skip] swisseph-wasm not found (set $SWISSEPH_WASM to a dev install's src/swisseph.js). Reference step skipped; exit 0.", (e as Error).message); process.exit(0); }

const swe = new SwissEph(); await swe.initSwissEph();
swe.set_sid_mode(swe.SE_SIDM_LAHIRI, 0, 0);
const SID = swe.SEFLG_SIDEREAL, MOS = swe.SEFLG_MOSEPH ?? 4;
const SE: Record<string, number> = { Sun: swe.SE_SUN, Moon: swe.SE_MOON, Mars: swe.SE_MARS, Mercury: swe.SE_MERCURY, Jupiter: swe.SE_JUPITER, Venus: swe.SE_VENUS, Saturn: swe.SE_SATURN };
const SE_MEAN_NODE = 10;

// Component-specific tolerances (arcmin) — acceptable spread, not a regression gate.
const TOL = { planet: 2.0, moon: 2.0, ascendant: 5.0, node: 2.0, ayanamsaArcsec: 60 };
// ADDITIONAL agreement guard (added after the Lahiri anchor correction; does NOT replace or loosen TOL above).
// The corrected engine agrees with Swiss to ~0.2" (mean ayanamsa, ascendant); the retired ICRC anchor was ~14.5" off
// (ascendant/Moon ~30"). These bounds are tight enough to catch that regression yet sit well above observed agreement.
const GUARD = { ayanamsaMeanArcsec: 0.5, ayanamsaTrueArcsec: 1.0, ascendantArcsec: 10 };

const jdUT = (d: Date) => swe.julday(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600);
const sep = (a: number, b: number) => { const x = Math.abs(a - b) % 360; return x > 180 ? 360 - x : x; };
const am = (d: number) => Math.round(d * 60 * 100) / 100;

const rows: any[] = []; let maxPlanet = 0, maxAsc = 0, skipped = 0; const breaches: string[] = [];
for (const p of profiles) {
  const [y, mo, d] = p.date.split("-").map(Number); const [h, mi] = p.time.split(":").map(Number);
  let utc: Date; try { utc = resolveLocalInstant({ year: y, month: mo, day: d, hour: h, minute: mi }, p.tz).utc; }
  catch (e) { rows.push({ id: p.id, skipped: (e as Error).message }); skipped++; continue; }
  let chart; try { chart = computeBirthChart(utc, p.lat, p.lon); } catch (e) { rows.push({ id: p.id, skipped: (e as Error).message }); skipped++; continue; }
  const jd = jdUT(utc); const per: any = {};
  for (const name of Object.keys(SE)) {
    const mb = chart.planets[name as keyof typeof chart.planets].longitude;
    const se = swe.calc_ut(jd, SE[name], MOS | SID)[0];
    const delta = am(sep(mb, se)); per[name] = { prod: +mb.toFixed(4), swe: +se.toFixed(4), deltaArcmin: delta };
    const tol = name === "Moon" ? TOL.moon : TOL.planet;
    if (delta > tol) breaches.push(`${p.id} ${name} ${delta}' > ${tol}'`);
    if (name !== "Moon") maxPlanet = Math.max(maxPlanet, delta);
  }
  // node (Rahu, MEAN): production uses the mean node; Swiss-Eph SE_MEAN_NODE (10), sidereal.
  const mbRahu = chart.planets.Rahu.longitude;
  const seRahu = swe.calc_ut(jd, SE_MEAN_NODE, MOS | SID)[0];
  const nodeDelta = am(sep(mbRahu, seRahu));
  if (nodeDelta > TOL.node) breaches.push(`${p.id} Rahu(mean node) ${nodeDelta}' > ${TOL.node}'`);
  per.Rahu = { prod: +mbRahu.toFixed(4), swe: +seRahu.toFixed(4), deltaArcmin: nodeDelta };
  // ascendant & ayanamsa. Swiss-Eph sidereal ascendant = houses_ex(jd, SEFLG_SIDEREAL, lat, lon, 'W').ascmc[0].
  const seAsc = (() => { try { const hs = swe.houses_ex(jd, SID, p.lat, p.lon, "W"); return hs?.ascmc?.[0] ?? hs?.ascendant ?? null; } catch { return null; } })();
  const ascDelta = seAsc != null ? am(sep(chart.ascendant.longitude, seAsc)) : null;
  if (ascDelta != null) { maxAsc = Math.max(maxAsc, ascDelta); if (ascDelta > TOL.ascendant) breaches.push(`${p.id} ascendant ${ascDelta}' > ${TOL.ascendant}'`); }
  const ayanArcsec = Math.abs(lahiriAyanamsa(utc) - swe.get_ayanamsa_ut(jd)) * 3600;
  if (ayanArcsec > TOL.ayanamsaArcsec) breaches.push(`${p.id} ayanamsa ${ayanArcsec.toFixed(1)}" > ${TOL.ayanamsaArcsec}"`);
  const meanErr = Math.abs(lahiriAyanamsa(utc) - swe.get_ayanamsa_ex_ut(jd, MOS | 64 /* SEFLG_NONUT */)) * 3600;
  const trueErr = Math.abs(lahiriAyanamsaTrue(utc) - swe.get_ayanamsa_ex_ut(jd, MOS)) * 3600;
  if (meanErr > GUARD.ayanamsaMeanArcsec) breaches.push(`${p.id} GUARD mean ayanamsa ${meanErr.toFixed(2)}" > ${GUARD.ayanamsaMeanArcsec}"`);
  if (trueErr > GUARD.ayanamsaTrueArcsec) breaches.push(`${p.id} GUARD true ayanamsa ${trueErr.toFixed(2)}" > ${GUARD.ayanamsaTrueArcsec}"`);
  if (ascDelta != null && ascDelta * 60 > GUARD.ascendantArcsec) breaches.push(`${p.id} GUARD ascendant ${(ascDelta * 60).toFixed(1)}" > ${GUARD.ascendantArcsec}"`);
  rows.push({ id: p.id, utc: utc.toISOString(), planets: per, node: { prod: +mbRahu.toFixed(4), swe: +seRahu.toFixed(4), deltaArcmin: nodeDelta }, ascendant: { prod: +chart.ascendant.longitude.toFixed(4), swe: seAsc, deltaArcmin: ascDelta }, ayanamsaDeltaArcsec: +ayanArcsec.toFixed(2) });
}

writeFileSync(path.join(here, "compare-prod-results.json"), JSON.stringify({ generatedAt: new Date().toISOString(), sweVersion: swe.version(), ephem: "Moshier (no .se1 files)", tolerances: TOL, rows }, null, 2));
console.log(`\n=== PRODUCTION vs Swiss-Eph (Moshier) — delta arcmin ===`);
console.log("profile".padEnd(26), "Sun Moon Mars Merc Jup Ven Sat Node asc'  ayanΔ\"");
for (const r of rows) {
  if (r.skipped) { console.log(r.id.padEnd(26), "skipped:", r.skipped); continue; }
  const g = (n: string) => String(r.planets[n].deltaArcmin).padStart(4);
  console.log(r.id.padEnd(26), g("Sun"), g("Moon"), g("Mars"), g("Mercury"), g("Jupiter"), g("Venus"), g("Saturn"), String(r.node.deltaArcmin).padStart(4), String(r.ascendant.deltaArcmin ?? "n/a").padStart(5), String(r.ayanamsaDeltaArcsec).padStart(6));
}
console.log(`\nComparable: ${rows.length - skipped}/${rows.length} (skipped ${skipped}, incl. expected DST-gap rejections). Max non-Moon planet Δ: ${maxPlanet}'  Max ascendant Δ: ${maxAsc}'`);
// This is the EXPLICITLY-ENABLED independent reference comparison (not the golden snapshot). It must FAIL on
// any tolerance breach so a silent "incomplete reference validation passed" cannot happen.
const ascMissing = rows.filter((r) => !r.skipped && r.ascendant.deltaArcmin == null).map((r) => r.id);
if (ascMissing.length) breaches.push(`ascendant comparison unavailable for: ${ascMissing.join(", ")} (Swiss-Eph houses API)`);
if (breaches.length) { console.log(`\nREFERENCE TOLERANCE BREACHES / GAPS (${breaches.length}):\n  ` + breaches.join("\n  ")); console.log("\nREFERENCE FAIL"); process.exit(1); }
console.log("\nREFERENCE PASS — all comparisons within component tolerances.");
