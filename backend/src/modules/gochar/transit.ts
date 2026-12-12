/**
 * Vedic transit (Gochar) calculations on top of the existing sidereal engine (chart.engine.ts, analysis.ts).
 * Everything is sidereal, Lahiri ayanamsa, geocentric, mean Rahu/Ketu: the same conventions as the Janma Kundali. No second engine.
 */
import { computePlanets, siderealPlanetLongitude, type BirthChart } from "../gemstone/chart.engine.js";
import { isCombust, nakshatraOf, retrogradeSet } from "../gemstone/analysis.js";
import { PLANETS, type Planet } from "../gemstone/gemstone.catalogue.js";

/** Asia/Kolkata has no daylight saving: a fixed +05:30 offset is exact. */
const IST_MS = 330 * 60_000;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** 00:00 IST at the start of an IST calendar date (YYYY-MM-DD). */
export const istDayStart = (dateKey: string): Date => new Date(Date.parse(`${dateKey}T00:00:00Z`) - IST_MS);

/**
 * The documented reference time for a day's positions: 06:00 IST (about local sunrise across India), the instant a Hindu day is
 * conventionally counted from. All "today" facts are computed for this one instant.
 */
export const REFERENCE_HOUR_IST = 6;
export const referenceInstant = (dateKey: string): Date => new Date(istDayStart(dateKey).getTime() + REFERENCE_HOUR_IST * HOUR);

export const addDays = (dateKey: string, n: number): string => new Date(Date.parse(`${dateKey}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

export const istParts = (d: Date): { date: string; time: string } => {
  const s = new Date(d.getTime() + IST_MS).toISOString();
  return { date: s.slice(0, 10), time: s.slice(11, 16) };
};

export interface GrahaTransit {
  planet: Planet;
  longitude: number;
  rashiIndex: number;
  degreeInSign: number;
  retrograde: boolean;
  combust: boolean;
  nakshatra: string;
  pada: number;
}

const snapshotCache = new Map<number, Record<Planet, GrahaTransit>>();

/** Sidereal positions, retrograde and combustion of the nine grahas at one instant. Cached: the same instant serves all twelve Rashis. */
export const transitSnapshot = (instant: Date): Record<Planet, GrahaTransit> => {
  const key = instant.getTime();
  const hit = snapshotCache.get(key);
  if (hit) return hit;
  const positions = computePlanets(instant);
  const retro = retrogradeSet(instant);
  // isCombust only reads chart.planets
  const chartLike = { planets: positions } as unknown as BirthChart;
  const out = {} as Record<Planet, GrahaTransit>;
  for (const p of PLANETS) {
    const pos = positions[p];
    const nak = nakshatraOf(pos.longitude);
    out[p] = {
      planet: p, longitude: pos.longitude, rashiIndex: pos.signIndex, degreeInSign: pos.degreeInSign,
      retrograde: retro.has(p), combust: p !== "Sun" && isCombust(p, chartLike, retro.has(p)),
      nakshatra: nak.name, pada: nak.pada,
    };
  }
  if (snapshotCache.size > 64) snapshotCache.clear();
  snapshotCache.set(key, out);
  return out;
};

const sign = (planet: Planet, t: number) => Math.floor(siderealPlanetLongitude(planet, new Date(t)) / 30);

/** Scan step (hours) per graha. Small enough that a graha cannot enter and leave a sign between two samples. */
const INGRESS_STEP_H: Record<Planet, number> = { Moon: 3, Sun: 12, Mercury: 12, Venus: 12, Mars: 24, Jupiter: 24, Saturn: 24, Rahu: 24, Ketu: 24 };

export interface Ingress { planet: Planet; fromRashi: number; toRashi: number; at: Date; retrograde: boolean }

/** Instant (to the minute) at which a graha's sidereal sign changes between two samples that are known to differ. */
const bisect = (lo: number, hi: number, differs: (t: number) => boolean): number => {
  while (hi - lo > 30_000) {
    const mid = Math.floor((lo + hi) / 2);
    if (differs(mid)) hi = mid; else lo = mid;
  }
  return hi;
};

/** Sign-change moments (ingress / Sankranti-style) for the given grahas in [from, to). */
export const findIngresses = (from: Date, to: Date, planets: readonly Planet[] = PLANETS): Ingress[] => {
  const out: Ingress[] = [];
  for (const planet of planets) {
    const step = INGRESS_STEP_H[planet] * HOUR;
    let prevT = from.getTime();
    let prevSign = sign(planet, prevT);
    for (let t = prevT + step; ; t += step) {
      const tt = Math.min(t, to.getTime());
      const s = sign(planet, tt);
      if (s !== prevSign) {
        const at = bisect(prevT, tt, (x) => sign(planet, x) !== prevSign);
        const before = sign(planet, at - 60_000);
        out.push({ planet, fromRashi: before, toRashi: sign(planet, at), at: new Date(at), retrograde: isMovingBackwards(planet, at) });
        prevSign = sign(planet, at);
        prevT = at;
        if (tt >= to.getTime()) break;
        t = at;
        continue;
      }
      prevT = tt;
      if (tt >= to.getTime()) break;
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
};

const norm180 = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
/** Longitudinal speed sign over a two-hour window: negative means moving backwards. */
const speed = (planet: Planet, t: number) => norm180(siderealPlanetLongitude(planet, new Date(t + HOUR)) - siderealPlanetLongitude(planet, new Date(t - HOUR)));
const isMovingBackwards = (planet: Planet, t: number) => speed(planet, t) < 0;

export interface Station { planet: Planet; type: "retrograde" | "direct"; at: Date; rashiIndex: number; degreeInSign: number }

/** Retrograde ("Vakri") and direct ("Margi") station moments: where the geocentric longitudinal speed changes sign. Nodes never station (mean). */
export const findStations = (from: Date, to: Date, planets: readonly Planet[] = ["Mars", "Mercury", "Jupiter", "Venus", "Saturn"]): Station[] => {
  const out: Station[] = [];
  const step = 12 * HOUR;
  for (const planet of planets) {
    let prevT = from.getTime();
    let prevBack = isMovingBackwards(planet, prevT);
    for (let t = prevT + step; ; t += step) {
      const tt = Math.min(t, to.getTime());
      const back = isMovingBackwards(planet, tt);
      if (back !== prevBack) {
        const at = bisect(prevT, tt, (x) => isMovingBackwards(planet, x) !== prevBack);
        const lon = siderealPlanetLongitude(planet, new Date(at));
        out.push({ planet, type: back ? "retrograde" : "direct", at: new Date(at), rashiIndex: Math.floor(lon / 30), degreeInSign: lon % 30 });
        prevBack = back;
      }
      prevT = tt;
      if (tt >= to.getTime()) break;
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
};
