/**
 * Reproduces MyBhagya's EXACT calculation formulas (copied verbatim from
 * backend/src/modules/gemstone/chart.engine.ts + panchang.ts) so the benchmark
 * computes the real engine's outputs without importing TypeScript source.
 * Imports the already-installed astronomy-engine (no new production deps).
 *
 * Also provides a TOPOCENTRIC Moon longitude for the geocentric-vs-topocentric
 * convention comparison, and a tithi computed with an ARBITRARY ayanamsa to
 * demonstrate tithi's ayanamsa-independence.
 */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const require = createRequire(import.meta.url);
// Resolve the installed engine from the backend workspace.
const here = path.dirname(fileURLToPath(import.meta.url));
const enginePath = path.resolve(here, "../../../../backend/node_modules/astronomy-engine/astronomy.js");
export const Astronomy = require(enginePath);

export const norm = (d) => ((d % 360) + 360) % 360;
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

// ---- chart.engine.ts verbatim constants/formulas ----
export const LAHIRI_AYANAMSA_J2000 = 23.85306;
const centuries = (time) => time.tt / 36525;
const precessionDegrees = (T) => (5028.796195 * T + 1.1054348 * T * T) / 3600;
export const lahiriAyanamsa = (date) =>
  LAHIRI_AYANAMSA_J2000 + precessionDegrees(centuries(Astronomy.MakeTime(date)));

const BODIES = {
  Sun: Astronomy.Body.Sun, Moon: Astronomy.Body.Moon, Mars: Astronomy.Body.Mars,
  Mercury: Astronomy.Body.Mercury, Jupiter: Astronomy.Body.Jupiter,
  Venus: Astronomy.Body.Venus, Saturn: Astronomy.Body.Saturn,
};

/** Tropical ecliptic longitude of date (true equinox of date), geocentric + aberration. */
export const tropicalLongitudeOfDate = (body, date) => {
  const time = Astronomy.MakeTime(date);
  return norm(Astronomy.Ecliptic(Astronomy.GeoVector(body, time, true)).elon);
};

export const siderealGeo = (body, date) =>
  norm(tropicalLongitudeOfDate(body, date) - lahiriAyanamsa(date));

/** Mean ascending node (Meeus ch.47), tropical of date. */
export const meanNodeTropical = (date) => {
  const T = centuries(Astronomy.MakeTime(date));
  return norm(125.0445479 - 1934.1362891 * T + 0.0020754 * T * T + (T * T * T) / 467441);
};

/** Tropical ascendant (chart.engine.ts verbatim). */
export const tropicalAscendant = (date, latitude, longitude) => {
  const time = Astronomy.MakeTime(date);
  const gstHours = Astronomy.SiderealTime(time);
  const ramc = rad(norm(gstHours * 15 + longitude));
  const eps = rad(Astronomy.e_tilt(time).tobl);
  const phi = rad(latitude);
  const asc = Math.atan2(
    Math.cos(ramc),
    -(Math.sin(ramc) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps)),
  );
  return norm(deg(asc));
};

/** TOPOCENTRIC Moon ecliptic-of-date longitude (not in the current engine; for comparison).
 * geocentric Moon vector (EQJ, aberration) minus the observer's geocentric position (EQJ). */
export const topocentricMoonLongitude = (date, latitude, longitude) => {
  const time = Astronomy.MakeTime(date);
  const geo = Astronomy.GeoVector(Astronomy.Body.Moon, time, true); // EQJ AU
  const obs = Astronomy.ObserverVector(time, new Astronomy.Observer(latitude, longitude, 0), false); // EQJ AU
  const v = new Astronomy.Vector(geo.x - obs.x, geo.y - obs.y, geo.z - obs.z, time);
  return norm(Astronomy.Ecliptic(v).elon);
};

export const topocentricMoonSidereal = (date, latitude, longitude) =>
  norm(topocentricMoonLongitude(date, latitude, longitude) - lahiriAyanamsa(date));

/** Tithi number (1..30) from tropical Moon-Sun elongation — ayanamsa-independent by construction. */
export const tithiFromElongation = (date) => Math.floor(norm(Astronomy.MoonPhase(date)) / 12) + 1;

/** Same tithi but computed from (siderealMoon - siderealSun) with an ARBITRARY ayanamsa, to prove invariance. */
export const tithiFromSiderealDiff = (date, arbitraryAyanamsa) => {
  const time = Astronomy.MakeTime(date);
  const moon = norm(Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Moon, time, true)).elon) - arbitraryAyanamsa;
  const sun = norm(Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Sun, time, true)).elon) - arbitraryAyanamsa;
  return Math.floor(norm(moon - sun) / 12) + 1;
};

export const SIGNS = ["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
export const NAK = ["Ashwini","Bharani","Krittika","Rohini","Mrigashira","Ardra","Punarvasu","Pushya","Ashlesha","Magha","Purva Phalguni","Uttara Phalguni","Hasta","Chitra","Swati","Vishakha","Anuradha","Jyeshtha","Mula","Purva Ashadha","Uttara Ashadha","Shravana","Dhanishta","Shatabhisha","Purva Bhadrapada","Uttara Bhadrapada","Revati"];
export const signOf = (lon) => SIGNS[Math.floor(norm(lon) / 30)];
export const degInSign = (lon) => norm(lon) - Math.floor(norm(lon) / 30) * 30;
export const nakOf = (lon) => {
  const span = 360 / 27, l = norm(lon), i = Math.min(26, Math.floor(l / span));
  return { name: NAK[i], pada: Math.min(4, Math.floor((l - i * span) / (span / 4)) + 1) };
};

export const ALL_BODIES = BODIES;
