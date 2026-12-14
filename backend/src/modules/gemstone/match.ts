/**
 * Jodi Jyotish: Ashtakoota (Guna Milan) plus Mangal Dosha for two people, from real sidereal positions.
 *
 * Both people need a date of birth. Birth time and birthplace are optional, and nothing is ever assumed for them:
 *  - Both people gave both: the exact calculation (MatchResult), unchanged.
 *  - Anything missing: a PartialMatchResult. The Moon is followed across EVERY instant the birth could have happened,
 *    the unchanged koota() is run for every Moon sign / Nakshatra / pada that occurs, and the lowest and highest
 *    totals are returned. No noon time, default city or default time zone is used.
 * The Ascendant, houses, birth chart and Mangal Dosha need both a birth time and a birthplace, so they exist only for a
 * person who gave both.
 */
import { computePlanets } from "./chart.engine.js";
import { resolveBirthInstant, validateLocalDateTime } from "./birth.time.js";
import { buildKundali, type KundaliResult } from "./kundali.js";
import { koota, type AshtakootaResult } from "./ashtakoota.js";
import { NAKSHATRAS } from "./analysis.js";
import { SIGNS, type Sign } from "./gemstone.catalogue.js";
import { ValidationError, parsePlace, type CalculateInput } from "./gemstone.service.js";

export interface MangalCheck {
  present: boolean;
  marsHouse: number;
  note: string;
}

export interface MatchResult {
  a: KundaliResult;
  b: KundaliResult;
  ashtakoota: AshtakootaResult;
  mangal: { a: MangalCheck; b: MangalCheck; verdict: string };
}

export interface PartialPerson {
  timeGiven: boolean;
  placeGiven: boolean;
  /** Every Moon sign / Nakshatra possible for this person. One entry means it is certain. */
  moonSigns: Sign[];
  nakshatras: string[];
  /** Venus sign, only when it is the same at every possible instant. */
  venusSign: Sign | null;
  /** Full chart and Mangal check, only with both birth time and birthplace. */
  chart: KundaliResult | null;
  mangal: MangalCheck | null;
}

export type DoshaStatus = "absent" | "present" | "cancelled" | "uncertain";

export interface PartialMatchResult {
  mode: "partial";
  a: PartialPerson;
  b: PartialPerson;
  total: { min: number; max: number; of: 36 };
  kootas: { koota: string; max: number; low: number; high: number }[];
  doshas: { name: "Nadi Dosha" | "Bhakoot Dosha"; status: DoshaStatus }[];
  mangalVerdict: string | null;
  limitations: string[];
}

const MANGAL_HOUSES = [1, 2, 4, 7, 8, 12];
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
/** The earliest and latest UTC offsets in civil use (hours). Used only when no birthplace was given. */
const MAX_OFFSET_EAST_H = 14;
const MAX_OFFSET_WEST_H = 12;
const HOUR = 3_600_000;

const mangal = (k: KundaliResult): MangalCheck => {
  const mars = k.planets?.find((p) => p.planet === "Mars");
  if (!mars) return { present: false, marsHouse: 0, note: "Not calculated." };
  const present = MANGAL_HOUSES.includes(mars.house);
  return {
    present,
    marsHouse: mars.house,
    note: present
      ? `Mars is in house ${mars.house} from the Lagna, one of the houses (1, 2, 4, 7, 8, 12) that tradition calls Mangal Dosha.`
      : `Mars is in house ${mars.house} from the Lagna, which is not one of the Mangal Dosha houses (1, 2, 4, 7, 8, 12).`,
  };
};

const mangalVerdict = (ma: MangalCheck, mb: MangalCheck) =>
  ma.present && mb.present
    ? "Both charts show Mangal Dosha. Tradition commonly treats this as balancing out."
    : ma.present || mb.present
      ? "Only one chart shows Mangal Dosha. Tradition suggests consulting an astrologer about remedies and exceptions."
      : "Neither chart shows Mangal Dosha.";

interface MatchPerson {
  dateOfBirth: string;
  timeOfBirth: string | null;
  place: CalculateInput["place"] | null;
}

const parseMatchPerson = (body: unknown): MatchPerson => {
  if (!body || typeof body !== "object") throw new ValidationError("Request body is required.");
  const v = body as { dateOfBirth?: unknown; timeOfBirth?: unknown; timeUnknown?: unknown; place?: unknown };
  if (typeof v.dateOfBirth !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v.dateOfBirth)) {
    throw new ValidationError("Date of birth must be in YYYY-MM-DD format.");
  }
  let timeOfBirth: string | null = null;
  if (v.timeUnknown !== true && v.timeOfBirth !== undefined && v.timeOfBirth !== null && v.timeOfBirth !== "") {
    // A time that was typed but is wrong is rejected, never quietly treated as missing.
    if (typeof v.timeOfBirth !== "string" || !TIME_PATTERN.test(v.timeOfBirth)) throw new ValidationError("Birth time must be in HH:mm format.");
    timeOfBirth = v.timeOfBirth;
  }
  // Same rule for the place: omitted is allowed, a broken one is rejected.
  const place = v.place === undefined || v.place === null ? null : parsePlace(v.place);
  return { dateOfBirth: v.dateOfBirth, timeOfBirth, place };
};

/** The earliest and latest UTC instants the birth could have happened, given what was entered. */
export const birthWindow = (p: MatchPerson): { start: Date; end: Date } => {
  const [year, month, day] = p.dateOfBirth.split("-").map(Number);
  const [hour, minute] = p.timeOfBirth ? p.timeOfBirth.split(":").map(Number) : [12, 0]; // hour/minute only validate the date here
  validateLocalDateTime({ year, month, day, hour, minute });
  const date = { year, month, day };
  if (p.place) {
    const tz = p.place.timezone;
    if (p.timeOfBirth) {
      const at = resolveBirthInstant({ ...date, hour, minute }, tz).utc;
      return { start: at, end: at };
    }
    // Some places change their clocks at midnight. The user gave no time, so that must never become an error: a skipped
    // first hour moves the start to 01:00, a skipped last hour ends at 22:59, and a repeated last hour is included.
    const at = (h: number, m: number) => resolveBirthInstant({ ...date, hour: h, minute: m }, tz);
    let start: Date;
    try {
      start = at(0, 0).utc;
    } catch {
      start = at(1, 0).utc;
    }
    let end: Date;
    try {
      const last = at(23, 59);
      end = last.ambiguous ? new Date(last.utc.getTime() + HOUR) : last.utc;
    } catch {
      end = at(22, 59).utc;
    }
    return { start, end };
  }
  const first = Date.UTC(year, month - 1, day, p.timeOfBirth ? hour : 0, p.timeOfBirth ? minute : 0);
  const last = Date.UTC(year, month - 1, day, p.timeOfBirth ? hour : 23, p.timeOfBirth ? minute : 59);
  return { start: new Date(first - MAX_OFFSET_EAST_H * HOUR), end: new Date(last + MAX_OFFSET_WEST_H * HOUR) };
};

/**
 * One representative longitude for every distinct stretch of the Moon's path from `from` to `to`. koota() only changes
 * at a pada edge (every 3°20', which includes all Nakshatra and sign edges) or at 15° of a sign (the Vashya split).
 */
export const moonSamples = (from: number, to: number): number[] => {
  const span = (((to - from) % 360) + 360) % 360;
  if (span === 0) return [from];
  const edges = new Set<number>();
  for (let k = Math.floor(from / (10 / 3)); k * (10 / 3) < from + span; k++) edges.add(k * (10 / 3));
  for (let k = Math.floor((from - 15) / 30); k * 30 + 15 < from + span; k++) edges.add(k * 30 + 15);
  const cuts = [from, ...[...edges].filter((e) => e > from + 1e-9).sort((x, y) => x - y), from + span];
  // Both ends of the path are included too, in case one sits exactly on an edge.
  const wrap = (x: number) => ((x % 360) + 360) % 360;
  return [wrap(from), ...cuts.slice(1).map((c, i) => wrap((cuts[i] + c) / 2)), wrap(to)];
};

const unique = <T>(v: T[]) => [...new Set(v)];

const partialMatch = (inA: MatchPerson, inB: MatchPerson, now: Date): PartialMatchResult => {
  const person = (p: MatchPerson) => {
    const { start, end } = birthWindow(p);
    const first = computePlanets(start);
    const last = computePlanets(end);
    const samples = moonSamples(first.Moon.longitude, last.Moon.longitude);
    const chart = p.timeOfBirth && p.place ? buildKundali({ ...p, timeUnknown: false, place: p.place }, now) : null;
    return { p, samples, venus: first.Venus.sign === last.Venus.sign ? first.Venus.sign : null, chart };
  };
  const a = person(inA);
  const b = person(inB);
  const results = a.samples.flatMap((x) => b.samples.map((y) => koota(x, y)));

  const summarise = (s: ReturnType<typeof person>, side: "a" | "b"): PartialPerson => ({
    timeGiven: !!s.p.timeOfBirth,
    placeGiven: !!s.p.place,
    moonSigns: unique(results.map((r) => r.moons[side].sign)).sort((x, y) => SIGNS.indexOf(x) - SIGNS.indexOf(y)),
    nakshatras: unique(results.map((r) => r.moons[side].nakshatra)).sort((x, y) => NAKSHATRAS.indexOf(x as never) - NAKSHATRAS.indexOf(y as never)),
    venusSign: s.venus,
    chart: s.chart,
    mangal: s.chart ? mangal(s.chart) : null,
  });
  const pa = summarise(a, "a");
  const pb = summarise(b, "b");

  const doshaStatus = (name: "Nadi Dosha" | "Bhakoot Dosha"): DoshaStatus => {
    const seen = unique(results.map((r) => {
      const d = r.doshas.find((x) => x.name === name)!;
      return !d.present ? "absent" : d.cancelled ? "cancelled" : "present";
    }));
    return seen.length === 1 ? (seen[0] as DoshaStatus) : "uncertain";
  };
  const totals = results.map((r) => r.total);

  const missing = (who: string, s: PartialPerson) =>
    s.timeGiven && s.placeGiven ? [] : [`${who}: ${!s.timeGiven && !s.placeGiven ? "birth time and birthplace were" : !s.timeGiven ? "birth time was" : "birthplace was"} not given.`];

  return {
    mode: "partial",
    a: pa,
    b: pb,
    total: { min: Math.min(...totals), max: Math.max(...totals), of: 36 },
    kootas: results[0].kootas.map((k, i) => ({
      koota: k.koota,
      max: k.max,
      low: Math.min(...results.map((r) => r.kootas[i].score)),
      high: Math.max(...results.map((r) => r.kootas[i].score)),
    })),
    doshas: [
      { name: "Nadi Dosha", status: doshaStatus("Nadi Dosha") },
      { name: "Bhakoot Dosha", status: doshaStatus("Bhakoot Dosha") },
    ],
    mangalVerdict: pa.mangal && pb.mangal ? mangalVerdict(pa.mangal, pb.mangal) : null,
    limitations: [
      ...missing("First person", pa),
      ...missing("Second person", pb),
      "The score covers every moment each birth could have happened. No time or place was assumed.",
      "The Ascendant, houses, birth chart and Mangal Dosha are calculated only for a person with both a birth time and a birthplace.",
    ],
  };
};

export function buildMatch(bodyA: unknown, bodyB: unknown, now: Date = new Date()): MatchResult | PartialMatchResult {
  const inA = parseMatchPerson(bodyA);
  const inB = parseMatchPerson(bodyB);
  if (!inA.timeOfBirth || !inA.place || !inB.timeOfBirth || !inB.place) return partialMatch(inA, inB, now);

  const person = (p: MatchPerson) => {
    const [y, m, d] = p.dateOfBirth.split("-").map(Number);
    const [hh, mm] = p.timeOfBirth!.split(":").map(Number);
    const inst = resolveBirthInstant({ year: y, month: m, day: d, hour: hh, minute: mm }, p.place!.timezone);
    const chart = buildKundali({ ...p, timeUnknown: false, place: p.place! }, now);
    return { chart, moon: computePlanets(inst.utc).Moon.longitude };
  };
  const a = person(inA);
  const b = person(inB);
  const ma = mangal(a.chart);
  const mb = mangal(b.chart);
  return { a: a.chart, b: b.chart, ashtakoota: koota(a.moon, b.moon), mangal: { a: ma, b: mb, verdict: mangalVerdict(ma, mb) } };
}
