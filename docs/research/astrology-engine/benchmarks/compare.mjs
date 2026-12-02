/**
 * Full planet-by-planet MyBhagya (astronomy-engine) vs Swiss Ephemeris benchmark.
 * Requires `swisseph-wasm` installed in the CURRENT working directory (a SANDBOX dir).
 * Edit REPO below if your checkout path differs. Run from the sandbox dir.
 */
import SwissEph from 'swisseph-wasm';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const require = createRequire(import.meta.url);
// Repo root derived from this file's location (benchmarks → astrology-engine → research → docs → repo).
// Override with $REPO_ROOT if the layout differs. No machine-specific absolute path.
const REPO = process.env.REPO_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const A = require(path.join(REPO, "backend/node_modules/astronomy-engine/astronomy.js"));

const norm = d => ((d % 360) + 360) % 360;
const cent = t => t.tt / 36525;
const prec = T => (5028.796195 * T + 1.1054348 * T * T) / 3600;
const ayan = date => 23.85306 + prec(cent(A.MakeTime(date)));
const trop = (b, date) => norm(A.Ecliptic(A.GeoVector(b, A.MakeTime(date), true)).elon);
const sidGeo = (b, date) => norm(trop(b, date) - ayan(date));
const meanNode = date => { const T = cent(A.MakeTime(date)); return norm(125.0445479 - 1934.1362891 * T + 0.0020754 * T * T + T * T * T / 467441); };
const MB = { Sun: A.Body.Sun, Moon: A.Body.Moon, Mars: A.Body.Mars, Mercury: A.Body.Mercury, Jupiter: A.Body.Jupiter, Venus: A.Body.Venus, Saturn: A.Body.Saturn };

const fmtC = new Map();
const ffor = tz => { let f = fmtC.get(tz); if (!f) { f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }); fmtC.set(tz, f); } return f; };
const zoff = (tz, at) => { const p = {}; for (const x of ffor(tz).formatToParts(at)) if (x.type !== "literal") p[x.type] = Number(x.value); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(at.getTime() / 1000) * 1000; };
const resolve = (y, mo, d, h, mi, tz) => { const wall = Date.UTC(y, mo - 1, d, h, mi); const DAY = 864e5; const offs = new Set([zoff(tz, new Date(wall - DAY)), zoff(tz, new Date(wall)), zoff(tz, new Date(wall + DAY))]); const ms = []; for (const o of offs) { const c = new Date(wall - o); if (zoff(tz, c) === o && !ms.some(m => m.utc.getTime() === c.getTime())) ms.push({ utc: c }); } if (!ms.length) return null; ms.sort((a, b) => a.utc - b.utc); return ms[0].utc; };

const swe = new SwissEph(); await swe.initSwissEph();
swe.set_sid_mode(swe.SE_SIDM_LAHIRI, 0, 0);
const SID = swe.SEFLG_SIDEREAL, MOS = swe.SEFLG_MOSEPH != null ? swe.SEFLG_MOSEPH : 4;
const SE = { Sun: swe.SE_SUN, Moon: swe.SE_MOON, Mars: swe.SE_MARS, Mercury: swe.SE_MERCURY, Jupiter: swe.SE_JUPITER, Venus: swe.SE_VENUS, Saturn: swe.SE_SATURN };
const SE_MEAN_NODE = 10;
const jdUT = d => { const u = new Date(d); return swe.julday(u.getUTCFullYear(), u.getUTCMonth() + 1, u.getUTCDate(), u.getUTCHours() + u.getUTCMinutes() / 60 + u.getUTCSeconds() / 3600); };
const sep = (a, b) => { let x = Math.abs(a - b) % 360; return x > 180 ? 360 - x : x; };
const arcmin = d => Math.round(d * 60 * 100) / 100;

const { profiles } = JSON.parse(readFileSync(REPO + "/docs/research/astrology-engine/benchmarks/profiles.json", "utf8"));
const rows = []; let maxNon = 0;
for (const p of profiles) {
  const [y, mo, d] = p.date.split("-").map(Number), [h, mi] = p.time.split(":").map(Number);
  const utc = resolve(y, mo, d, h, mi, p.tz); if (!utc) { rows.push({ id: p.id, note: "DST gap / unresolved" }); continue; }
  const jd = jdUT(utc); const per = {};
  for (const name of Object.keys(MB)) {
    const mb = sidGeo(MB[name], utc), se = swe.calc_ut(jd, SE[name], MOS | SID)[0], dmin = arcmin(sep(mb, se));
    per[name] = { mb: +mb.toFixed(4), se: +se.toFixed(4), deltaArcmin: dmin };
    if (name !== "Moon" && dmin > maxNon) maxNon = dmin;
  }
  const mbR = norm(meanNode(utc) - ayan(utc)), seR = swe.calc_ut(jd, SE_MEAN_NODE, MOS | SID)[0];
  per.Rahu_mean = { mb: +mbR.toFixed(4), se: +seR.toFixed(4), deltaArcmin: arcmin(sep(mbR, seR)) };
  rows.push({ id: p.id, utc: utc.toISOString(), planets: per });
}
writeFileSync(REPO + "/docs/research/astrology-engine/benchmarks/swisseph-compare.json", JSON.stringify({ generatedAt: new Date().toISOString(), sweVersion: swe.version(), ephem: "Moshier (no .se1 files)", ayanamsaNote: "MyBhagya mean-Lahiri @23.85306 vs Swiss-Eph SE_SIDM_LAHIRI", rows }, null, 2));
console.log("=== MyBhagya vs Swiss-Eph: sidereal longitude delta (arcmin) ===");
console.log("profile".padEnd(26), "Sun  Moon  Mars  Merc  Jup  Ven  Sat  Rahu");
for (const r of rows) {
  if (r.note) { console.log(r.id.padEnd(26), r.note); continue; }
  const g = n => String(r.planets[n].deltaArcmin).padStart(5);
  console.log(r.id.padEnd(26), g("Sun"), g("Moon"), g("Mars"), g("Mercury"), g("Jupiter"), g("Venus"), g("Saturn"), g("Rahu_mean"));
}
console.log("\nMax non-Moon planet delta:", maxNon, "arcmin");
