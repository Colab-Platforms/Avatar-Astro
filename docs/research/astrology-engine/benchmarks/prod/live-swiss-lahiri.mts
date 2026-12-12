/**
 * LIVE independent comparison of the PRODUCTION engine (backend/src/modules/gemstone/chart.engine.ts) with Swiss Ephemeris.
 * Developer tool only: Swiss Ephemeris (swisseph-wasm, AGPL/GPL) is NOT a dependency of MyBhagya and must not become one.
 * Install it in a throwaway sandbox OUTSIDE the repo (npm init -y && npm i swisseph-wasm), then from backend/:
 *   SWISSEPH_WASM="<sandbox>/node_modules/swisseph-wasm/src/swisseph.js" npx tsx ../docs/research/astrology-engine/benchmarks/prod/live-swiss-lahiri.mts
 * Without SWISSEPH_WASM it prints a notice and exits 0.
 * Matching settings: SE_SIDM_LAHIRI, SEFLG_SIDEREAL, Moshier (no .se1 files), geocentric apparent, mean node (SE_MEAN_NODE = 10),
 * Ascendant from swe_houses_ex with SEFLG_SIDEREAL, UT input on both sides (each library applies its own Delta-T).
 * Results recorded 2026-12-10 are in backend/docs/vedic-conversion-notes.md, section 0.
 */
import { pathToFileURL } from "node:url";
const SWISS = process.env.SWISSEPH_WASM;
if (!SWISS) { console.log("SWISSEPH_WASM not set: skipping the live Swiss Ephemeris comparison."); process.exit(0); }
const E = await import("../../../../../backend/src/modules/gemstone/chart.engine.ts");
const A = await import("../../../../../backend/src/modules/gemstone/analysis.ts");
const SwissEph = (await import(pathToFileURL(SWISS).href)).default;
const swe = new SwissEph(); await swe.initSwissEph();
console.log("swe version:", swe.version());
const MOSEPH = 4, SIDEREAL = 65536, NONUT = 64;
swe.set_sid_mode(1, 0, 0); // SE_SIDM_LAHIRI
const BODY: Record<string, number> = { Sun: 0, Moon: 1, Mercury: 2, Venus: 3, Mars: 4, Jupiter: 5, Saturn: 6, Rahu: 10 };
const norm = (x: number) => ((x % 360) + 360) % 360;
const d = (a: number, b: number) => { let x = norm(a - b); if (x > 180) x -= 360; return x * 3600; }; // arcsec
const PLACES = [["Delhi",28.6139,77.209],["Mumbai",19.076,72.8777],["Chennai",13.0827,80.2707],["London",51.5074,-0.1278],["New York",40.7128,-74.006],["Sydney",-33.8688,151.2093],["Helsinki",60.1699,24.9384],["Quito",-0.18,-78.4678],["Reykjavik",64.1466,-21.9426],["Cape Town",-33.9249,18.4241]] as const;
let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const stats: Record<string, number[]> = {};
const push = (k: string, v: number) => (stats[k] ??= []).push(v);
const byCentury: Record<string, Record<string, number>> = {};
const worst: Record<string, string> = {};
const N = 400;
for (let i = 0; i < N; i++) {
  const year = 1900 + Math.floor(rnd() * 201);
  const dt = new Date(Date.UTC(year, Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28), Math.floor(rnd() * 24), Math.floor(rnd() * 60), Math.floor(rnd() * 60)));
  const jd = swe.julday(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate(), dt.getUTCHours() + dt.getUTCMinutes() / 60 + dt.getUTCSeconds() / 3600);
  const [name, lat, lon] = PLACES[i % PLACES.length];
  const mine = E.computeBirthChart(dt, lat, lon);
  const cen = String(Math.floor(year / 100) * 100);
  const rec = (k: string, v: number) => { push(k, v); const c = (byCentury[k] ??= {}); c[cen] = Math.max(c[cen] ?? 0, Math.abs(v)); if (Math.abs(v) >= Math.max(...stats[k].map(Math.abs))) worst[k] = `${dt.toISOString()} ${name}`; };
  // ayanamsa
  const sTrue = swe.get_ayanamsa_ex_ut(jd, MOSEPH);
  const sMean = swe.get_ayanamsa_ex_ut(jd, MOSEPH | NONUT);
  rec("ayanamsa TRUE", (E.lahiriAyanamsaTrue(dt) - sTrue) * 3600);
  rec("ayanamsa MEAN", (E.lahiriAyanamsa(dt) - sMean) * 3600);
  // planets (sidereal, geocentric apparent)
  for (const [p, b] of Object.entries(BODY)) {
    const s = swe.calc_ut(jd, b, MOSEPH | SIDEREAL)[0];
    const m = mine.planets[p as keyof typeof mine.planets].longitude;
    rec(p, d(m, s));
    if (p === "Rahu") { rec("Ketu", d(mine.planets.Ketu.longitude, norm(s + 180))); }
  }
  // ascendant, sidereal whole-sign
  const h = swe.houses_ex(jd, SIDEREAL | MOSEPH, lat, lon, "W");
  rec("Ascendant", d(mine.ascendant.longitude, h.ascmc[0]));
}
const q = (a: number[], p: number) => { const s = [...a].map(Math.abs).sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
console.log("\nN =", N, "instants, 1900-2100, 10 locations. Differences = engine - Swiss, arcseconds.");
console.log("quantity".padEnd(16), "mean".padStart(8), "mean|d|".padStart(8), "p95|d|".padStart(8), "max|d|".padStart(8));
for (const [k, v] of Object.entries(stats)) {
  const mean = v.reduce((a, b) => a + b, 0) / v.length; const ma = v.reduce((a, b) => a + Math.abs(b), 0) / v.length;
  console.log(k.padEnd(16), mean.toFixed(3).padStart(8), ma.toFixed(3).padStart(8), q(v, 0.95).toFixed(3).padStart(8), q(v, 1).toFixed(3).padStart(8), "  worst:", worst[k]);
}
console.log("\nMax |d| by century (arcsec):");
for (const [k, c] of Object.entries(byCentury)) console.log(k.padEnd(16), Object.entries(c).map(([cc, v]) => `${cc}:${v.toFixed(2)}`).join("  "));

// Boundary classification: 6000 random instants, sidereal Sun/Moon/Mars/Saturn/Rahu
const names = ["Sun", "Moon", "Mars", "Saturn", "Rahu"] as const;
const dis: Record<string, { sign: number; nak: number; pada: number; n: number; minDistSign: number }> = {};
for (const p of names) dis[p] = { sign: 0, nak: 0, pada: 0, n: 0, minDistSign: 99 };
const explain: string[] = [];
for (let i = 0; i < 6000; i++) {
  const year = 1900 + Math.floor(rnd() * 201);
  const dt = new Date(Date.UTC(year, Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28), Math.floor(rnd() * 24), Math.floor(rnd() * 60)));
  const jd = swe.julday(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate(), dt.getUTCHours() + dt.getUTCMinutes() / 60);
  const mine = E.computePlanets(dt);
  for (const p of names) {
    const s = swe.calc_ut(jd, BODY[p], MOSEPH | SIDEREAL)[0]; const m = mine[p].longitude; const o = dis[p]; o.n++;
    const nm = A.nakshatraOf(m), ns = A.nakshatraOf(s);
    const sg = Math.floor(m / 30) !== Math.floor(s / 30), nk = nm.index !== ns.index, pd = nk || nm.pada !== ns.pada;
    if (sg) o.sign++; if (nk) o.nak++; if (pd) o.pada++;
    if (sg || nk || pd) { const gap = Math.abs(d(m, s)); const bd = (x: number, w: number) => { const r = x % w; return Math.min(r, w - r) * 3600; }; const near = Math.min(bd(s, 30), bd(s, 360 / 27), bd(s, 360 / 108)); if (explain.length < 400) explain.push(`${p}: |diff|=${gap.toFixed(2)}" , Swiss lon distance to nearest boundary=${near.toFixed(2)}"`); if (near > gap + 0.5) console.log("UNEXPLAINED boundary mismatch", p, dt.toISOString(), gap, near); }
  }
}
console.log("\nClassification disagreements out of 6000 instants each (sign / nakshatra / pada):");
for (const p of names) console.log(p.padEnd(7), `sign ${dis[p].sign}`, `nakshatra ${dis[p].nak}`, `pada ${dis[p].pada}`);
console.log("All mismatches explained by the boundary being closer than the longitude difference unless an UNEXPLAINED line appears above.");
