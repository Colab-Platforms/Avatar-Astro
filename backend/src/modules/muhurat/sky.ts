/**
 * Memoised Panchang limbs. A search samples the same instants many times (window edges are bisected, changes are re-scanned, the day
 * timeline repeats samples), so identical instants are calculated once. Keyed by the exact millisecond: nothing is rounded, so a cached
 * value is identical to a fresh one.
 */
import { limbsAt, type Limbs } from "../gemstone/panchang.js";
import { siderealPlanetLongitude } from "../gemstone/chart.engine.js";

const MAX = 60_000;
const limbCache = new Map<number, Limbs>();

export const limbs = (t: Date): Limbs => {
  const k = t.getTime();
  let v = limbCache.get(k);
  if (!v) {
    v = limbsAt(t);
    if (limbCache.size >= MAX) limbCache.clear();
    limbCache.set(k, v);
  }
  return v;
};

/** Angular separation (0-180 degrees) of a planet from the Sun, sidereal. Combustion (asta) is judged on this. */
export const separationFromSun = (planet: "Venus" | "Jupiter", t: Date): number => {
  const d = Math.abs((((siderealPlanetLongitude(planet, t) - limbs(t).sunLongitude) % 360) + 360) % 360);
  return d > 180 ? 360 - d : d;
};
