/**
 * Accuracy benchmark runner (Phase E). Reproducible, self-contained.
 * Usage:  node docs/research/astrology-engine/benchmarks/run.mjs
 * Writes results.json next to this file and prints a human summary.
 *
 * It (1) dumps MyBhagya's sidereal positions/ascendant/nakshatra for each
 * synthetic profile, (2) quantifies geocentric-vs-topocentric Moon, (3) proves
 * tithi ayanamsa-invariance, and (4) tabulates the "mean Lahiri" ayanamsa at
 * reference epochs so it can be compared to published Swiss Ephemeris Lahiri.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import * as E from "./engine.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const { profiles } = JSON.parse(readFileSync(path.join(here, "profiles.json"), "utf8"));

// ---- timezone resolution (birth.time.ts resolveLocalInstant, verbatim logic) ----
const fmtCache = new Map();
const formatterFor = (tz) => {
  let f = fmtCache.get(tz);
  if (!f) { f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }); fmtCache.set(tz, f); }
  return f;
};
const zoneOffsetMs = (tz, at) => {
  const parts = {};
  for (const p of formatterFor(tz).formatToParts(at)) if (p.type !== "literal") parts[p.type] = Number(p.value);
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
};
const resolveLocalInstant = (y, mo, d, h, mi, tz) => {
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  const DAY = 86400000;
  const offs = new Set([zoneOffsetMs(tz, new Date(wall - DAY)), zoneOffsetMs(tz, new Date(wall)), zoneOffsetMs(tz, new Date(wall + DAY))]);
  const matches = [];
  for (const off of offs) {
    const cand = new Date(wall - off);
    if (zoneOffsetMs(tz, cand) === off && !matches.some((m) => m.utc.getTime() === cand.getTime())) matches.push({ utc: cand, offset: off });
  }
  if (matches.length === 0) return { error: "NONEXISTENT_LOCAL_TIME (DST gap)" };
  matches.sort((a, b) => a.utc.getTime() - b.utc.getTime());
  return { utc: matches[0].utc, offsetMinutes: Math.round(matches[0].offset / 60000), ambiguous: matches.length > 1 };
};

const r = (n, p = 4) => (n == null ? null : Math.round(n * 10 ** p) / 10 ** p);
const arcmin = (deg) => r(deg * 60, 2);

// ---- 1. ayanamsa at reference epochs (compare later to published Swiss Eph Lahiri) ----
const refEpochs = ["1900-01-01T00:00:00Z","1950-01-01T00:00:00Z","2000-01-01T12:00:00Z","2025-01-01T00:00:00Z"];
const ayanamsaTable = refEpochs.map((iso) => ({ epochUtc: iso, meanLahiriDeg: r(E.lahiriAyanamsa(new Date(iso)), 6), dms: toDMS(E.lahiriAyanamsa(new Date(iso))) }));
function toDMS(d) { const s = Math.sign(d); d = Math.abs(d); const D = Math.floor(d); const m = (d - D) * 60; const M = Math.floor(m); const S = Math.round((m - M) * 60); return `${s < 0 ? "-" : ""}${D}d ${M}' ${S}"`; }

// ---- 2+3. per-profile positions, geo-vs-topo Moon, tithi invariance ----
const results = [];
for (const p of profiles) {
  const [y, mo, d] = p.date.split("-").map(Number);
  const [h, mi] = p.time.split(":").map(Number);
  const inst = resolveLocalInstant(y, mo, d, h, mi, p.tz);
  if (inst.error) { results.push({ id: p.id, label: p.label, resolved: inst.error }); continue; }
  const date = inst.utc;

  const planets = {};
  for (const name of Object.keys(E.ALL_BODIES)) {
    const lon = E.siderealGeo(E.ALL_BODIES[name], date);
    planets[name] = { sidLon: r(lon), sign: E.signOf(lon), deg: r(E.degInSign(lon), 3), nak: E.nakOf(lon) };
  }
  const rahu = E.norm(E.meanNodeTropical(date) - E.lahiriAyanamsa(date));
  planets.Rahu = { sidLon: r(rahu), sign: E.signOf(rahu), deg: r(E.degInSign(rahu), 3), nak: E.nakOf(rahu) };

  const asc = E.norm(E.tropicalAscendant(date, p.lat, p.lon) - E.lahiriAyanamsa(date));

  // geocentric vs topocentric Moon
  const moonGeoSid = E.siderealGeo(E.ALL_BODIES.Moon, date);
  const moonTopoSid = E.topocentricMoonSidereal(date, p.lat, p.lon);
  let dMoon = moonTopoSid - moonGeoSid; if (dMoon > 180) dMoon -= 360; if (dMoon < -180) dMoon += 360;
  const geoNak = E.nakOf(moonGeoSid), topoNak = E.nakOf(moonTopoSid);

  // tithi invariance: tropical elongation vs sidereal-diff with an absurd ayanamsa
  const tithiTrop = E.tithiFromElongation(date);
  const tithiSid0 = E.tithiFromSiderealDiff(date, 0);
  const tithiSid99 = E.tithiFromSiderealDiff(date, 99.1234);

  results.push({
    id: p.id, label: p.label,
    resolvedUtc: date.toISOString(), utcOffsetMin: inst.offsetMinutes, dstAmbiguous: inst.ambiguous,
    ayanamsaDeg: r(E.lahiriAyanamsa(date), 6),
    ascendant: { sidLon: r(asc), sign: E.signOf(asc), deg: r(E.degInSign(asc), 3) },
    planets,
    moonGeoVsTopo: {
      geoSidLon: r(moonGeoSid), topoSidLon: r(moonTopoSid),
      deltaDeg: r(dMoon, 5), deltaArcmin: arcmin(dMoon),
      geoNak: `${geoNak.name} pada ${geoNak.pada}`, topoNak: `${topoNak.name} pada ${topoNak.pada}`,
      nakshatraOrPadaDiffers: geoNak.name !== topoNak.name || geoNak.pada !== topoNak.pada,
    },
    tithiInvariance: { fromTropicalElongation: tithiTrop, fromSiderealDiff_ayan0: tithiSid0, fromSiderealDiff_ayan99: tithiSid99, allEqual: tithiTrop === tithiSid0 && tithiSid0 === tithiSid99 },
  });
}

const out = { generatedAt: new Date().toISOString(), engine: "astronomy-engine (installed)", ayanamsaModel: "MyBhagya mean-Lahiri (J2000 23.85306 + IAU precession)", ayanamsaTable, results };
writeFileSync(path.join(here, "results.json"), JSON.stringify(out, null, 2));

// ---- human summary ----
console.log("=== Ayanamsa (MyBhagya mean-Lahiri) at reference epochs ===");
for (const a of ayanamsaTable) console.log(`  ${a.epochUtc}  ${a.meanLahiriDeg}°  (${a.dms})`);
console.log("\n=== Geocentric vs Topocentric Moon (sidereal longitude) ===");
for (const x of results) {
  if (x.resolved) { console.log(`  ${x.id}: ${x.resolved}`); continue; }
  const m = x.moonGeoVsTopo;
  console.log(`  ${x.id.padEnd(26)} Δ=${String(m.deltaArcmin).padStart(6)}'  geo=${m.geoNak}  topo=${m.topoNak}  ${m.nakshatraOrPadaDiffers ? "<-- NAK/PADA DIFFERS" : ""}`);
}
console.log("\n=== Tithi ayanamsa-invariance (tropical elongation vs sidereal-diff @ ayan 0 and 99.12) ===");
for (const x of results) {
  if (x.resolved) continue;
  const t = x.tithiInvariance;
  console.log(`  ${x.id.padEnd(26)} trop=${t.fromTropicalElongation} sid0=${t.fromSiderealDiff_ayan0} sid99=${t.fromSiderealDiff_ayan99}  ${t.allEqual ? "EQUAL ✓" : "*** DIFFER ***"}`);
}
console.log("\nWrote", path.join(here, "results.json"));
