/**
 * Lagna (rising sign) intervals at a place: the sidereal (Lahiri) ascendant sign and the exact local time it changes.
 * Informational: no event excludes a time because of its lagna, because the right lagna depends on the family's tradition and on the
 * charts of the people concerned, which a general search does not have.
 */
import { lahiriAyanamsaTrue, tropicalAscendant } from "../gemstone/chart.engine.js";

export const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"] as const;

const MIN = 60_000;
const norm = (d: number) => ((d % 360) + 360) % 360;
/** Sidereal ascendant sign index (0 = Aries) at an instant. */
export const lagnaSignAt = (t: Date, latitude: number, longitude: number): number =>
  Math.floor(norm(tropicalAscendant(t, latitude, longitude) - lahiriAyanamsaTrue(t)) / 30);

export interface LagnaInterval { sign: string; start: Date; end: Date }

/** Each lagna between `from` and `to`. The ascendant moves through a sign in roughly 1.5 to 3 hours, so a 15-minute scan cannot miss one. */
export const lagnaIntervals = (from: Date, to: Date, latitude: number, longitude: number): LagnaInterval[] => {
  const out: LagnaInterval[] = [];
  let curStart = from.getTime();
  let cur = lagnaSignAt(from, latitude, longitude);
  for (let t = from.getTime() + 15 * MIN; ; t += 15 * MIN) {
    const at = Math.min(t, to.getTime());
    const s = lagnaSignAt(new Date(at), latitude, longitude);
    if (s !== cur) {
      let lo = at - 15 * MIN, hi = at;
      while (hi - lo > 1000) { const mid = Math.floor((lo + hi) / 2); if (lagnaSignAt(new Date(mid), latitude, longitude) === cur) lo = mid; else hi = mid; }
      out.push({ sign: SIGNS[cur], start: new Date(curStart), end: new Date(hi) });
      curStart = hi; cur = s;
    }
    if (at >= to.getTime()) break;
  }
  out.push({ sign: SIGNS[cur], start: new Date(curStart), end: to });
  return out;
};
