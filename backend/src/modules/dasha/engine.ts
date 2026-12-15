/**
 * Vimshottari Dasha engine: pure, deterministic arithmetic. No AI, no I/O, no clock (the caller passes `asOf`).
 *
 * Method
 *  1. The Moon's SIDEREAL longitude at the birth instant (Lahiri, from chart.engine.ts) is normalised to [0, 360).
 *  2. Nakshatra index = floor(longitude / (360/27)); span = 13 deg 20 min.
 *  3. The Nakshatra lord is DASHA_ORDER[index mod 9]  (Ashwini = Ketu, Bharani = Venus, ... repeating).
 *  4. elapsed fraction   = (longitude - index * span) / span
 *     remaining fraction = 1 - elapsed
 *     balance at birth   = remaining * years(lord)
 *  5. The first Mahadasha began `elapsed * years(lord)` BEFORE birth; the rest follow in the cyclic order.
 *  6. Sub-periods: duration(child) = duration(parent) * years(child) / 120, in the cyclic order starting from the parent's
 *     lord. Boundaries are placed at parentStart + parentDuration * cumulativeYears / 120 and the last child ends exactly on
 *     the parent's end, so there are no gaps, no overlaps and no drift however long the chain is.
 *
 * Year convention: 1 dasha year = 365.25 days (the Julian year, 31 557 600 s). It is used for every level and is the same
 * convention as the Kundali's existing dasha (analysis.ts). Other software uses 360 days (savana), 365.2422 days (tropical)
 * or 365.25; the choice moves a date by about 1 day per 10 years of elapsed dasha, so dates may differ by days from
 * software using another convention. Instants are kept as exact UTC milliseconds; local dates are formatted for the birth
 * place's IANA time zone (historical offsets included).
 */
import { DASHA_ORDER, DASHA_YEARS, NAKSHATRAS, type NakshatraInfo } from "../gemstone/analysis.js";
import type { Planet } from "../gemstone/gemstone.catalogue.js";

export const DASHA_ENGINE_VERSION = "vimshottari-1.0";
export const DASHA_YEAR_DAYS = 365.25;
export const YEAR_MS = DASHA_YEAR_DAYS * 86_400_000;
export const CYCLE_YEARS = 120;
export const NAKSHATRA_SPAN_DEG = 360 / 27;
export const LEVELS = ["mahadasha", "antardasha", "pratyantardasha"] as const;

export interface DashaPeriod {
  lord: Planet;
  level: (typeof LEVELS)[number];
  /** Exact UTC instants. */
  start: string;
  end: string;
  /** Calendar dates at the birth place (IANA zone), YYYY-MM-DD. */
  startLocal: string;
  endLocal: string;
  /** Length in days (365.25-day years). */
  days: number;
  /** Only on a Mahadasha: it began before birth (the balance period). */
  startsBeforeBirth?: boolean;
  children?: DashaPeriod[];
}

export interface BirthNakshatra extends Pick<NakshatraInfo, "name" | "pada" | "lord" | "index"> {
  /** Moon's sidereal longitude, degrees [0, 360). */
  moonLongitude: number;
  degreesIntoNakshatra: number;
  elapsedFraction: number;
  remainingFraction: number;
}

export interface DashaTimeline {
  engineVersion: string;
  yearConvention: string;
  timeZone: string;
  birthUtc: string;
  nakshatra: BirthNakshatra;
  balanceAtBirth: { lord: Planet; years: number; days: number; ymd: { years: number; months: number; days: number } };
  mahadashas: DashaPeriod[];
}

export interface CurrentDasha {
  asOf: string;
  mahadasha: (DashaPeriod & { remainingDays: number }) | null;
  antardasha: (DashaPeriod & { remainingDays: number }) | null;
  pratyantardasha: (DashaPeriod & { remainingDays: number }) | null;
  /** The next Antardasha / Mahadasha changes after `asOf`. */
  upcoming: { level: "mahadasha" | "antardasha"; lord: Planet; parent?: Planet; start: string; startLocal: string }[];
}

export class DashaInputError extends Error {}

export const normalizeLongitude = (lon: number): number => ((lon % 360) + 360) % 360;

export const isValidTimeZone = (tz: string): boolean => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return typeof tz === "string" && tz.length > 0 && tz.length < 64;
  } catch {
    return false;
  }
};

const fmtCache = new Map<string, Intl.DateTimeFormat>();
/** YYYY-MM-DD of an instant in the given IANA zone. */
export const localDate = (ms: number, timeZone: string): string => {
  let f = fmtCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
    fmtCache.set(timeZone, f);
  }
  return f.format(new Date(ms));
};

export const birthNakshatra = (moonLongitude: number): BirthNakshatra => {
  if (!Number.isFinite(moonLongitude)) throw new DashaInputError("The Moon's longitude is not a finite number.");
  const lon = normalizeLongitude(moonLongitude);
  const index = Math.min(26, Math.floor(lon / NAKSHATRA_SPAN_DEG));
  const into = lon - index * NAKSHATRA_SPAN_DEG;
  const elapsed = Math.min(1, Math.max(0, into / NAKSHATRA_SPAN_DEG));
  return {
    name: NAKSHATRAS[index],
    pada: Math.min(4, Math.floor(into / (NAKSHATRA_SPAN_DEG / 4)) + 1),
    lord: DASHA_ORDER[index % 9],
    index,
    moonLongitude: lon,
    degreesIntoNakshatra: into,
    elapsedFraction: elapsed,
    remainingFraction: 1 - elapsed,
  };
};

/** Splits a length in days into whole years, months (30.4375 d) and days for display only. */
const toYmd = (days: number) => {
  const years = Math.floor(days / DASHA_YEAR_DAYS);
  const afterY = days - years * DASHA_YEAR_DAYS;
  const monthDays = DASHA_YEAR_DAYS / 12;
  const months = Math.floor(afterY / monthDays);
  return { years, months, days: Math.round(afterY - months * monthDays) };
};

const makePeriod = (lord: Planet, level: DashaPeriod["level"], startMs: number, endMs: number, tz: string): DashaPeriod => ({
  lord,
  level,
  start: new Date(startMs).toISOString(),
  end: new Date(endMs).toISOString(),
  startLocal: localDate(startMs, tz),
  endLocal: localDate(endMs, tz),
  days: (endMs - startMs) / 86_400_000,
});

/** The nine sub-periods of a period: cyclic order starting with the parent's own lord, durations in proportion to 120 years. */
const subPeriods = (parentLord: Planet, parentStart: number, parentEnd: number, level: DashaPeriod["level"], tz: string): DashaPeriod[] => {
  const first = DASHA_ORDER.indexOf(parentLord);
  const span = parentEnd - parentStart;
  const out: DashaPeriod[] = [];
  let cum = 0;
  let prevEnd = parentStart;
  for (let k = 0; k < 9; k++) {
    const lord = DASHA_ORDER[(first + k) % 9];
    cum += DASHA_YEARS[lord];
    const end = k === 8 ? parentEnd : Math.round(parentStart + (span * cum) / CYCLE_YEARS);
    out.push(makePeriod(lord, level, prevEnd, end, tz));
    prevEnd = end;
  }
  return out;
};

export interface BuildOptions {
  /** Moon's sidereal longitude at the exact birth instant. */
  moonLongitude: number;
  birthUtc: Date;
  timeZone: string;
  /** How many years after birth the timeline must cover (default 120). */
  coverYears?: number;
  /** Include the Pratyantardasha level (default true). */
  pratyantar?: boolean;
}

export const buildDashaTimeline = ({ moonLongitude, birthUtc, timeZone, coverYears = CYCLE_YEARS, pratyantar = true }: BuildOptions): DashaTimeline => {
  if (!(birthUtc instanceof Date) || Number.isNaN(birthUtc.getTime())) throw new DashaInputError("The birth time is not a valid instant.");
  if (!isValidTimeZone(timeZone)) throw new DashaInputError("The birth place's time zone is not valid.");
  const nak = birthNakshatra(moonLongitude);
  const birth = birthUtc.getTime();
  const startIdx = DASHA_ORDER.indexOf(nak.lord);
  const lordYears = DASHA_YEARS[nak.lord];
  const balanceYears = nak.remainingFraction * lordYears;
  const balanceDays = balanceYears * DASHA_YEAR_DAYS;

  let cursor = Math.round(birth - nak.elapsedFraction * lordYears * YEAR_MS);
  const horizon = birth + coverYears * YEAR_MS;
  const mahadashas: DashaPeriod[] = [];
  for (let i = 0; cursor < horizon && i < 30; i++) {
    const lord = DASHA_ORDER[(startIdx + i) % 9];
    const endExact = Math.round(cursor + DASHA_YEARS[lord] * YEAR_MS);
    const md = makePeriod(lord, "mahadasha", cursor, endExact, timeZone);
    if (i === 0 && cursor < birth) md.startsBeforeBirth = true;
    md.children = subPeriods(lord, cursor, endExact, "antardasha", timeZone);
    if (pratyantar) {
      for (const ad of md.children) {
        ad.children = subPeriods(ad.lord, Date.parse(ad.start), Date.parse(ad.end), "pratyantardasha", timeZone);
      }
    }
    mahadashas.push(md);
    cursor = endExact;
  }
  return {
    engineVersion: DASHA_ENGINE_VERSION,
    yearConvention: `1 dasha year = ${DASHA_YEAR_DAYS} days (Julian year); the same year length at every level`,
    timeZone,
    birthUtc: birthUtc.toISOString(),
    nakshatra: nak,
    balanceAtBirth: { lord: nak.lord, years: balanceYears, days: balanceDays, ymd: toYmd(balanceDays) },
    mahadashas,
  };
};

const within = (p: DashaPeriod, t: number) => t >= Date.parse(p.start) && t < Date.parse(p.end);
const withRemaining = (p: DashaPeriod, t: number) => ({ ...p, children: undefined, remainingDays: (Date.parse(p.end) - t) / 86_400_000 });

/** The periods running at `asOf` (the caller's current time) and the next transitions. Null levels when `asOf` is outside the timeline. */
export const currentDasha = (timeline: DashaTimeline, asOf: Date): CurrentDasha => {
  const t = asOf.getTime();
  const result: CurrentDasha = { asOf: asOf.toISOString(), mahadasha: null, antardasha: null, pratyantardasha: null, upcoming: [] };
  if (t < Date.parse(timeline.birthUtc)) return result;
  const mi = timeline.mahadashas.findIndex((m) => within(m, t));
  if (mi < 0) return result;
  const md = timeline.mahadashas[mi];
  result.mahadasha = withRemaining(md, t);
  const ads = md.children ?? [];
  const ai = ads.findIndex((a) => within(a, t));
  if (ai >= 0) {
    result.antardasha = withRemaining(ads[ai], t);
    const pd = (ads[ai].children ?? []).find((p) => within(p, t));
    if (pd) result.pratyantardasha = withRemaining(pd, t);
  }
  // Upcoming: the next three Antardasha starts (crossing into the next Mahadasha when needed), then the next Mahadasha.
  const flat: { md: DashaPeriod; ad: DashaPeriod }[] = [];
  for (const m of timeline.mahadashas.slice(mi)) for (const a of m.children ?? []) flat.push({ md: m, ad: a });
  for (const { md: m, ad: a } of flat) {
    if (Date.parse(a.start) > t && result.upcoming.filter((u) => u.level === "antardasha").length < 3) {
      result.upcoming.push({ level: "antardasha", lord: a.lord, parent: m.lord, start: a.start, startLocal: a.startLocal });
    }
  }
  const next = timeline.mahadashas[mi + 1];
  if (next) result.upcoming.push({ level: "mahadasha", lord: next.lord, start: next.start, startLocal: next.startLocal });
  result.upcoming.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  return result;
};
