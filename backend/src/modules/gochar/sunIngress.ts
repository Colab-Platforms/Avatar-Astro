/**
 * Surya Sankranti: the instants at which the Sun enters each sidereal Rashi (Lahiri) in one calendar year, in Indian Standard Time.
 *
 * Nothing here is a date table. Each instant comes from the existing engine: findIngresses() samples the Sun's sidereal longitude
 * (chart.engine.ts, true Lahiri ayanamsa, geocentric apparent) every 12 hours and bisects each sign change to 30 seconds. The
 * Sun then stays in that Rashi until the next ingress, so every Rashi's period is [its ingress, the next Rashi's ingress).
 *
 * The Sun enters every Rashi exactly once per calendar year (it moves about 1 degree a day): Makara in mid-January ... Dhanu in
 * mid-December. A year's periods are listed by the ingress that falls in that year, so Dhanu's period (entered in December) ends
 * in January of the NEXT year, at the next Makara Sankranti. The scan runs to mid-February of the next year so that end is found.
 *
 * Accuracy: the live Swiss Ephemeris comparison (backend/docs/vedic-conversion-notes.md, section 0.1) puts the engine's Sun within
 * 5.6 arcseconds; the Sun moves about 2.5 arcseconds per minute, so an ingress time is good to about 2-3 minutes (more far from the
 * present, where future Delta T is uncertain). Published Panchang times can differ by a few minutes for that reason.
 *
 * This is the Sun's Rashi (Surya Rashi / Surya Gochar). It is NOT a person's Janma Rashi, which is the Moon's sidereal sign at birth.
 */
import { findIngresses, istParts } from "./transit.js";
import { RASHIS, type Rashi } from "./rashi.js";

/** The years the engine has been checked against Swiss Ephemeris (1900-2100). Outside them we refuse rather than guess. */
export const SUN_INGRESS_MIN_YEAR = 1900;
export const SUN_INGRESS_MAX_YEAR = 2100;
export const SUN_INGRESS_TIME_ZONE = "Asia/Kolkata";

const IST_MS = 330 * 60_000;
const DAY = 86_400_000;
/** 00:00 IST on 1 January of `year`. */
const istYearStart = (year: number): number => Date.UTC(year, 0, 1) - IST_MS;

export interface IstMoment { date: string; time: string }
export interface SunIngressPeriod {
  rashi: Rashi;
  /** The instant the Sun enters the Rashi (UTC). */
  entersAt: Date;
  enters: IstMoment;
  /** The instant the Sun enters the next Rashi, i.e. leaves this one (UTC). For Dhanu this is in January of the next year. */
  leavesAt: Date;
  leaves: IstMoment;
}

export class SunIngressError extends Error {}

/** The engine finds each ingress to within 30 seconds; the IST date and time shown are rounded to the nearest minute. */
const toNearestMinute = (d: Date): Date => new Date(Math.round(d.getTime() / 60_000) * 60_000);

const cache = new Map<number, SunIngressPeriod[]>();

/**
 * The twelve Sun ingresses of `year` (IST calendar year), in Mesha ... Meena order. Throws SunIngressError for a year outside the
 * checked range or if the engine does not return exactly one ingress into each Rashi: the caller must report that, never fall back
 * to fixed dates.
 */
export const sunIngressesForYear = (year: number): SunIngressPeriod[] => {
  if (!Number.isInteger(year) || year < SUN_INGRESS_MIN_YEAR || year > SUN_INGRESS_MAX_YEAR) {
    throw new SunIngressError(`Year must be a whole number from ${SUN_INGRESS_MIN_YEAR} to ${SUN_INGRESS_MAX_YEAR}.`);
  }
  const hit = cache.get(year);
  if (hit) return hit;

  const start = istYearStart(year);
  const end = istYearStart(year + 1);
  // Through mid-February of the next year, so the ingress that ends this year's Dhanu period (Makara Sankranti) is included.
  const all = findIngresses(new Date(start), new Date(end + 45 * DAY), ["Sun"]);
  const inYear = all.filter((i) => i.at.getTime() >= start && i.at.getTime() < end);

  const periods: SunIngressPeriod[] = RASHIS.map((rashi) => {
    const into = inYear.filter((i) => i.toRashi === rashi.index);
    if (into.length !== 1) throw new SunIngressError(`Expected one Sun ingress into ${rashi.name} in ${year}, found ${into.length}.`);
    const entersAt = into[0].at;
    const next = all.find((i) => i.at.getTime() > entersAt.getTime() && i.toRashi === (rashi.index + 1) % 12);
    if (!next) throw new SunIngressError(`No Sun ingress after ${rashi.name} found for ${year}.`);
    return { rashi, entersAt, enters: istParts(toNearestMinute(entersAt)), leavesAt: next.at, leaves: istParts(toNearestMinute(next.at)) };
  });

  if (cache.size > 16) cache.clear();
  cache.set(year, periods);
  return periods;
};

/** The current calendar year in IST. */
export const currentIstYear = (now: Date = new Date()): number => new Date(now.getTime() + IST_MS).getUTCFullYear();

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const short = (isoDate: string): string => `${MON[Number(isoDate.slice(5, 7)) - 1]} ${Number(isoDate.slice(8, 10))}`;
const dayBefore = (isoDate: string): string => new Date(Date.parse(`${isoDate}T00:00:00Z`) - DAY).toISOString().slice(0, 10);

/**
 * The short "Apr 14 - May 14" form the public sign list has always carried: the IST entry date to the last IST date before the
 * next ingress date. Computed from the ingresses of one year, never stored.
 */
export const shortRange = (p: SunIngressPeriod): string => `${short(p.enters.date)} - ${short(dayBefore(p.leaves.date))}`;
