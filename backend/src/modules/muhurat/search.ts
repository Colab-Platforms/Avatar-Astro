/**
 * Muhurat search. Stateless and deterministic: the same event, place, dates and preferences always give the same windows.
 *
 * PIPELINE (each step is a separate function):
 *   1. Day context   - real local sunrise/sunset, weekday, lunar month, planet combustion (day level).
 *   2. Eligibility   - `evaluate(rule, ctx, instant)` returns the reasons an instant FAILS the event's rules (empty = suitable).
 *   3. Windows       - the daytime is sampled; runs of suitable instants become windows; each edge is then bisected to the minute.
 *   4. Ranking       - `scoreWindow` (documented below); the best window of each date is listed, best first.
 *
 * Panchang values come from `limbsAt` (the one shared engine in gemstone/panchang.ts); sunrise/sunset from the same engine.
 * Nothing is looked up or invented: a date with no qualifying instant says why.
 */
import { computePanchang, tithiName, type Limbs } from "../gemstone/panchang.js";
import { assertValidLocation } from "../gemstone/chart.engine.js";
import { isValidTimeZone } from "../gemstone/birth.time.js";
import { FestivalCalendar, FESTIVAL_CONVENTION, type Festival } from "./festivals.js";
import { dayPanchang, isPanchak, type DayPanchang } from "./calendar.js";
import { sunTimes } from "./sun.js";
import { DISHASHOOL, WEEKDAYS, choghadiyaFor, periodsFor, inPeriod, solarNoon, type Direction, type DayPeriods, type Period } from "./periods.js";
import { CONVENTIONS, DEFAULT_CONVENTION, EVENT_BY_ID, METHOD, UNIVERSAL, type EventRule } from "./rules.js";
import { limbs as limbsAt, separationFromSun } from "./sky.js";
import { SIGNS, lagnaIntervals } from "./lagna.js";
import { PersonalInputError, chandraHouse, parsePersonal, taraOf, GOOD_CHANDRA_HOUSES, type PersonalProfile } from "./personal.js";

export class MuhuratInputError extends Error {}

export type TimeOfDay = "any" | "morning" | "afternoon";

export interface MuhuratPlace {
  name: string;
  admin1: string | null;
  country: string | null;
  latitude: number;
  longitude: number;
  timezone: string;
}

export interface MuhuratRequest {
  event: string;
  place: MuhuratPlace;
  /** Local dates at the event place, YYYY-MM-DD, inclusive. */
  startDate: string;
  endDate: string;
  preferences?: { weekdays?: number[]; timeOfDay?: TimeOfDay; direction?: Direction };
  /** Drop the user's OWN weekday and time-of-day filters. The event's mandatory restrictions are never dropped. */
  relaxPreferences?: boolean;
  /** Which calendar convention to calculate in. Only the ids in CONVENTIONS are accepted. */
  convention?: string;
  /** Birth details turned into a natal Moon (null = a general, not personalized, search). */
  personal?: PersonalProfile | null;
  /** The current instant: times already past today (at the event place) are not offered. Omitted = nothing is clipped. */
  now?: Date;
}

export interface PanchangValues {
  tithi: string;
  paksha: "Shukla" | "Krishna";
  nakshatra: string;
  pada: number;
  yoga: string;
  karana: string;
}

export interface AvoidedPeriod { label: string; startLocal: string; endLocal: string }

export interface MuhuratWindow {
  date: string;
  weekday: string;
  startLocal: string; // HH:mm at the event place
  endLocal: string;
  startUtc: string;
  endUtc: string;
  durationMinutes: number;
  score: number;
  scoreParts: { label: string; points: number }[];
  /** Panchang at the start of the window. */
  panchang: PanchangValues;
  /** Elements that change inside the window, in words. */
  changes: string[];
  avoidedPeriods: AvoidedPeriod[];
  /**
   * Excellent / Good / Conditional: the window's score as a share of the best score this event's profile can give (see scoreWindow).
   * Every window, whatever its label, has cleared every mandatory restriction.
   */
  label: "Excellent" | "Good" | "Conditional";
  maxScore: number;
  /** Local time zone of every time in this window. */
  timezone: string;
  /** The mandatory restrictions that were checked and cleared for this window. */
  applied: string[];
  /** Preferred conditions of this event's profile: which the window meets and which it does not. */
  preferences: { met: string[]; missed: string[] };
  /** The lagna (rising sign) during the window, with exact local times. Informational. */
  lagna: { sign: string; startLocal: string; endLocal: string }[];
  /** Choghadiya at the start of the window (a quality factor, not a restriction). */
  choghadiya: { name: string; favourable: boolean } | null;
  /** Personalized evaluation at the start of the window; null in a general search. */
  personal: { tara: { number: number; name: string; favourable: boolean } | null; chandra: { house: number; favourable: boolean } | null } | null;
  status: "suitable";
  /** Festivals and observances on this date, and Panchak when it overlaps the window. Information only. */
  observances: string[];
  /** Why the window qualifies: only statements backed by the calculated values. */
  why: string[];
}

/** Why a date has no suitable window, interval by interval. Only built for dates with no window. */
export interface DayAnalysis {
  /** The daytime split wherever the set of failing conditions changes, with exact local times. */
  intervals: { startLocal: string; endLocal: string; reasons: string[] }[];
  /** Each failing condition, and whether it covers the whole daytime or only part of it (with the times). */
  scopes: { reason: string; scope: "whole day" | "part of the day"; spans: { startLocal: string; endLocal: string }[] }[];
  /** What would have to be different for a window to qualify, derived from the conditions that failed. */
  needs: string[];
}

export interface DayResult {
  analysis: DayAnalysis | null;
  date: string;
  weekday: string;
  sunrise: string | null;
  sunset: string | null;
  windows: MuhuratWindow[];
  bestScore: number;
  /** Why nothing qualified (empty when a window was found). */
  blockers: string[];
  avoidedPeriods: AvoidedPeriod[];
  abhijit: { startLocal: string; endLocal: string } | null;
  /** Local day facts: solar noon, day length, the next sunrise and the Choghadiya of the Vedic day. Null where the Sun does not rise or set. */
  dayInfo: { solarNoon: string; dayLengthMinutes: number; nextSunrise: string | null; choghadiya: { name: string; favourable: boolean; period: "day" | "night"; startLocal: string; endLocal: string }[] } | null;
  /** Festivals and observances calculated for this date and place. */
  festivals: Festival[];
  /** The day Panchang with the exact time each element changes (only for dates that have a suitable window). */
  panchang: DayPanchang | null;
}

export interface MuhuratResult {
  event: { id: string; label: string; confidence: string; basis: string; limitations: string[] };
  place: MuhuratPlace;
  startDate: string;
  endDate: string;
  method: { id: string; label: string; note: string };
  /** The Panchang elements and conditions that were actually evaluated for this event. */
  evaluated: string[];
  /** The calendar conventions in force, stated so nothing is mixed silently. */
  convention: { panchang: { id: string; label: string; note: string }; festivals: { id: string; label: string; note: string }; dayBoundary: string };
  /** Notes on seasonal restrictions in force during the search, with their exact local end time where it can be calculated. */
  seasonNotes: string[];
  rules: string[];
  /** The highest-ranked window. It is also present, unchanged, in days. */
  best: MuhuratWindow | null;
  days: DayResult[];
  totals: { days: number; daysWithWindows: number; windows: number; festivalDays: number };
  notes: string[];
  /** The rule profile applied, split into what removes a time, what ranks it and what only adds quality. */
  ruleProfile: RuleProfile;
  /** True when the user's own weekday and time-of-day filters were dropped for this result. */
  relaxed: boolean;
  /** What was and was not personalized. `performed` is true only when birth-based calculations were actually run. */
  personalization: { performed: boolean; natal: PersonalProfile["natal"] | null; evaluated: string[]; notEvaluated: string[] };
  methodology: Methodology;
  /** Present when there is no window: what was examined and what removed the candidates. Never empty of explanation. */
  noResult: NoResult | null;
}

export interface RuleProfile {
  id: string;
  label: string;
  tradition: string;
  confidence: string;
  /** A. Each of these removes a time. */
  mandatory: string[];
  /** B. These rank windows that already clear A. */
  preferred: string[];
  /** C. Smaller quality factors added to the score. */
  quality: string[];
  reviewNotes: string[];
}

export interface Methodology {
  astronomy: string;
  ayanamsa: string;
  convention: string;
  location: string;
  ruleProfile: string;
  personalization: string;
  disclaimer: string;
}

export interface NoResult {
  daysExamined: number;
  /** Conditions that removed candidate times, most frequent first, with the number of dates each covered entirely. */
  eliminators: { reason: string; wholeDays: number; partDays: number }[];
  /** Seasonal restrictions that were in force during the range. */
  seasonal: string[];
  /** A plain statement of how restrictive this profile is for this range. */
  restrictiveness: string;
  /** Calculation or location-data problems met during the search. Empty when there were none. */
  issues: string[];
  /** Whether dropping the user's own filters would give windows, and how many. Null when no such filters were set. */
  relaxedPreview: { windows: number; days: number } | null;
}

/* ---------------- dates and local time ---------------- */

const SAMPLE_MIN = 10;
const MIN_WINDOW_MIN = 20;
const MIN = 60_000;
const YMD = /^\d{4}-\d{2}-\d{2}$/;

const pad = (n: number) => String(n).padStart(2, "0");
const parseYmd = (s: string) => { const [year, month, day] = s.split("-").map(Number); return { year, month, day }; };
const addDays = (s: string, n: number): string => {
  const { year, month, day } = parseYmd(s);
  const d = new Date(Date.UTC(year, month - 1, day + n));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};
const daysBetween = (a: string, b: string): number => {
  const x = parseYmd(a), y = parseYmd(b);
  return Math.round((Date.UTC(y.year, y.month - 1, y.day) - Date.UTC(x.year, x.month - 1, x.day)) / 86_400_000);
};
const validYmd = (s: unknown): s is string => {
  if (typeof s !== "string" || !YMD.test(s)) return false;
  const { year, month, day } = parseYmd(s);
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
};

const fmtCache = new Map<string, Intl.DateTimeFormat>();
const fmt = (tz: string) => {
  let f = fmtCache.get(tz);
  if (!f) { f = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }); fmtCache.set(tz, f); }
  return f;
};
/** HH:mm at the event place. */
export const hm = (tz: string, d: Date): string => fmt(tz).format(d);
const minuteOfDay = (tz: string, d: Date): number => { const [h, m] = hm(tz, d).split(":").map(Number); return h * 60 + m; };
const todayAt = (tz: string, now: Date): string => {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return p;
};

const floorMinute = (d: Date) => new Date(Math.floor(d.getTime() / MIN) * MIN);
const ceilMinute = (d: Date) => new Date(Math.ceil(d.getTime() / MIN) * MIN);

/* ---------------- input ---------------- */

export const MAX_DAYS = 366;

export const parseMuhuratRequest = (raw: unknown, now: Date = new Date()): MuhuratRequest => {
  const b = (raw ?? {}) as Record<string, unknown>;
  if (typeof b.event !== "string" || !EVENT_BY_ID[b.event]) throw new MuhuratInputError("Please choose one of the events.");
  const p = (b.place ?? {}) as Record<string, unknown>;
  const lat = Number(p.latitude), lon = Number(p.longitude);
  if (typeof p.name !== "string" || !p.name.trim() || !Number.isFinite(lat) || !Number.isFinite(lon)) throw new MuhuratInputError("Please select the event location from the search results.");
  if (typeof p.timezone !== "string" || !isValidTimeZone(p.timezone)) throw new MuhuratInputError("The selected location has no valid time zone.");
  try { assertValidLocation(lat, lon); } catch (e) { throw new MuhuratInputError((e as Error).message); }
  if (!validYmd(b.startDate) || !validYmd(b.endDate)) throw new MuhuratInputError("Please enter a valid start and end date.");
  if (b.endDate < b.startDate) throw new MuhuratInputError("The end date must be on or after the start date.");
  if (daysBetween(b.startDate, b.endDate) + 1 > MAX_DAYS) throw new MuhuratInputError(`Please search at most ${MAX_DAYS} days at a time.`);
  if (b.startDate < todayAt(p.timezone, now)) throw new MuhuratInputError("The start date cannot be in the past at the event location.");
  if (b.convention != null && !CONVENTIONS.some((c) => c.id === b.convention)) throw new MuhuratInputError(`This calendar convention is not supported. Supported: ${CONVENTIONS.map((c) => c.id).join(", ")}.`);

  const pr = (b.preferences ?? {}) as Record<string, unknown>;
  const weekdays = Array.isArray(pr.weekdays) ? [...new Set(pr.weekdays.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))] : undefined;
  const timeOfDay: TimeOfDay = pr.timeOfDay === "morning" || pr.timeOfDay === "afternoon" ? pr.timeOfDay : "any";
  const direction = (["North", "South", "East", "West"] as const).find((d) => d === pr.direction);
  let personal: PersonalProfile | null = null;
  try { personal = b.personal == null ? null : parsePersonal(b.personal); } catch (e) {
    if (e instanceof PersonalInputError) throw new MuhuratInputError(e.message);
    throw e;
  }
  return {
    event: b.event,
    place: { name: p.name.trim().slice(0, 80), admin1: typeof p.admin1 === "string" ? p.admin1 : null, country: typeof p.country === "string" ? p.country : null, latitude: lat, longitude: lon, timezone: p.timezone },
    startDate: b.startDate,
    endDate: b.endDate,
    preferences: { weekdays: weekdays?.length ? weekdays : undefined, timeOfDay, direction },
    relaxPreferences: b.relaxPreferences === true,
    convention: typeof b.convention === "string" ? b.convention : DEFAULT_CONVENTION,
    personal,
    now,
  };
};

/* ---------------- day context ---------------- */

interface DayCtx {
  date: string;
  weekdayIndex: number;
  rise: Date;
  set: Date;
  periods: DayPeriods;
  masaRise: { name: string; adhika: boolean } | null;
  masaSet: { name: string; adhika: boolean } | null;
  risePaksha: Limbs["paksha"];
  /** Panchak is excluded for this search (the event rules, or Travel towards the south). */
  panchakAvoid: boolean;
  /** Reasons that rule out the whole day (weekday, ...). */
  dayFails: string[];
  /** The user's optional time-of-day filter in force ("any" once relaxed). */
  timeOfDay: TimeOfDay;
  personal: PersonalProfile | null;
  now: Date | null;
}

const needsMonth = (r: EventRule) => r.avoid.adhika || r.avoid.chaturmas || r.avoid.pitruPaksha;
const isKharmas = (sunLongitude: number) => { const sign = Math.floor((((sunLongitude % 360) + 360) % 360) / 30); return sign === 8 || sign === 11; };
const KHARMAS_REASON = "Kharmas (the Sun is in Dhanu or Meena) is avoided";
const ASTA_REASON = { Venus: "Shukra (Venus) is combust (asta)", Jupiter: "Guru (Jupiter) is combust (asta)" } as const;

/** `full`: keep evaluating a date that already failed a day-level rule, so every disqualifier is reported (used for short searches). */
const dayContext = (rule: EventRule, req: MuhuratRequest, date: string, full = false): DayCtx | { date: string; noSun: true } => {
  const { place } = req;
  const ymd = parseYmd(date);
  const sun = sunTimes(place, date);
  if (!sun) return { date, noSun: true };
  const { rise, set } = sun;
  const weekdayIndex = new Date(Date.UTC(ymd.year, ymd.month - 1, ymd.day)).getUTCDay();
  const dayFails: string[] = [];

  const relax = req.relaxPreferences === true;
  const prefDays = relax ? undefined : req.preferences?.weekdays;
  if (prefDays && !prefDays.includes(weekdayIndex)) dayFails.push(`${WEEKDAYS[weekdayIndex]} is not one of your preferred weekdays`);
  if (rule.restricted.weekdays.includes(weekdayIndex)) dayFails.push(`${WEEKDAYS[weekdayIndex]} is a restricted weekday for this event`);
  const dir = req.preferences?.direction;
  if (rule.id === "travel" && dir && DISHASHOOL[weekdayIndex] === dir) dayFails.push(`${WEEKDAYS[weekdayIndex]} is Dishashool for ${dir}: that direction is unfavourable on this weekday`);

  let masaRise: DayCtx["masaRise"] = null;
  let masaSet: DayCtx["masaSet"] = null;
  const risePaksha = limbsAt(rise).paksha;
  if ((!dayFails.length || full) && needsMonth(rule)) {
    const p = computePanchang({ localDate: date, time: null, place, allowFuture: true });
    masaRise = { name: p.masa.name, adhika: p.masa.adhika };
    masaSet = masaRise;
    if (risePaksha === "krishna" && limbsAt(set).paksha === "shukla") {
      const q = computePanchang({ localDate: date, time: { hour: Number(hm(place.timezone, set).slice(0, 2)), minute: Number(hm(place.timezone, set).slice(3)) }, place, allowFuture: true });
      masaSet = { name: q.masa.name, adhika: q.masa.adhika };
    }
  }
  // Kharmas covering the whole daytime needs no 10-minute scan: the Sun's sign is the same at sunrise and sunset (long searches only;
  // short searches scan every date so the analysis can show the exact times).
  if (!full && rule.avoid.kharmas && isKharmas(limbsAt(rise).sunLongitude) && isKharmas(limbsAt(set).sunLongitude)) dayFails.push(KHARMAS_REASON);
  const panchakAvoid = !!rule.avoid.panchak || (rule.id === "travel" && dir === "South");
  return { date, weekdayIndex, rise, set, periods: periodsFor(weekdayIndex, rise, set), masaRise, masaSet, risePaksha, panchakAvoid, dayFails, timeOfDay: relax ? "any" : (req.preferences?.timeOfDay ?? "any"), personal: req.personal ?? null, now: req.now ?? null };
};

/* ---------------- eligibility ---------------- */

const inWithin = (l: Limbs) => ((l.tithiNumber - 1) % 15) + 1;

/**
 * Chaturmas: Ashadha Shukla Ekadashi (Devshayani) through Kartika Shukla Ekadashi (Prabodhini), by Amanta month, paksha and the
 * tithi within the paksha. Both Ekadashi tithis are inside it, so a date is free of Chaturmas only once Kartika Shukla Ekadashi ends.
 */
export const inChaturmas = (masa: string, paksha: "shukla" | "krishna", tithiInPaksha: number): boolean =>
  (masa === "Ashadha" && paksha === "shukla" && tithiInPaksha >= 11) || masa === "Shravana" || masa === "Bhadrapada" || masa === "Ashvina" || (masa === "Kartika" && paksha === "shukla" && tithiInPaksha <= 11);

/**
 * Reasons this instant does NOT qualify. Empty = every MANDATORY restriction of the event is cleared.
 * Preferred conditions (weekday, and the nakshatra and tithi lists where the profile does not make them mandatory) never appear here:
 * they rank a window, they do not remove it.
 */
export const evaluate = (rule: EventRule, ctx: DayCtx, t: Date, tz: string): string[] => {
  const l = limbsAt(t);
  const fails: string[] = [];
  const n = inWithin(l);
  const tn = tithiName(l.paksha, n).name;

  if (ctx.now && t < ctx.now) fails.push("This time has already passed at the event location");

  if (l.tithiNumber === 30 && UNIVERSAL.avoidAmavasya) fails.push("Amavasya is avoided");
  else if (rule.mandatory.tithi && rule.tithis.allowed) { if (!rule.tithis.allowed.includes(n)) fails.push(`Tithi ${tn} is not among the suitable tithis`); }
  else if (((rule.tithis.avoid ?? UNIVERSAL.defaultAvoidTithis) as readonly number[]).includes(n) && n !== 15) fails.push(`Tithi ${tn} is a Rikta tithi, which is avoided`);

  if (rule.mandatory.nakshatra) {
    if (!rule.nakshatras.best.includes(l.nakshatra.name) && !rule.nakshatras.good.includes(l.nakshatra.name)) fails.push(`Nakshatra ${l.nakshatra.name} is not among the suitable nakshatras`);
  } else if (rule.restricted.nakshatras.includes(l.nakshatra.name)) {
    fails.push(`Nakshatra ${l.nakshatra.name} is a harsh (Ugra or Tikshna) nakshatra, avoided for this event`);
  }
  if ((UNIVERSAL.avoidYogas as readonly string[]).includes(l.yoga)) fails.push(`Yoga ${l.yoga} is avoided`);
  if ((UNIVERSAL.avoidKaranas as readonly string[]).includes(l.karana)) fails.push("Vishti (Bhadra) karana is avoided");
  if (rule.avoid.kharmas && isKharmas(l.sunLongitude)) fails.push(KHARMAS_REASON);
  for (const planet of rule.avoid.asta) if (separationFromSun(planet, t) < UNIVERSAL.astaDegrees[planet]) fails.push(ASTA_REASON[planet]);

  const masa = ctx.risePaksha === "krishna" && l.paksha === "shukla" ? ctx.masaSet : ctx.masaRise;
  if (masa) {
    if (rule.avoid.adhika && masa.adhika) fails.push("Adhika masa (the extra month) is avoided");
    if (rule.avoid.pitruPaksha && !masa.adhika && masa.name === "Bhadrapada" && l.paksha === "krishna") fails.push("Pitru Paksha is avoided");
    if (rule.avoid.chaturmas) {
      if (inChaturmas(masa.name, l.paksha, n) && !masa.adhika) fails.push("Chaturmas (Devshayani to Prabodhini Ekadashi) is avoided");
    }
  }

  if (ctx.panchakAvoid && isPanchak(l)) fails.push("Panchak (the Moon from Dhanishta pada 3 to Revati) is avoided");
  if (inPeriod(t, ctx.periods.rahuKalam)) fails.push("Rahu Kalam");
  if (inPeriod(t, ctx.periods.yamaganda)) fails.push("Yamaganda");
  if (inPeriod(t, ctx.periods.gulika)) fails.push("Gulika Kalam");

  const p = ctx.personal;
  if (p) {
    if (p.natal.nakshatraIndex != null) {
      const tara = taraOf(p.natal.nakshatraIndex, l.nakshatra.index);
      if (!tara.ok) fails.push(`Tara Bala: the Moon is in your ${tara.name} tara (${tara.number}), which is avoided`);
    }
    if (p.natal.signIndex != null) {
      const house = chandraHouse(p.natal.signIndex, SIGNS.indexOf(l.moonSign as (typeof SIGNS)[number]));
      if (!GOOD_CHANDRA_HOUSES.includes(house)) fails.push(`Chandra Bala: the Moon is in the ${house}th house from your birth Moon sign, which is avoided`);
    }
  }

  if (ctx.timeOfDay !== "any") {
    const m = minuteOfDay(tz, t);
    if (ctx.timeOfDay === "morning" && m >= 720) fails.push("Outside your preferred time of day (morning)");
    if (ctx.timeOfDay === "afternoon" && m < 720) fails.push("Outside your preferred time of day (afternoon)");
  }
  return fails;
};

/* ---------------- ranking ---------------- */

export interface Extras { abhijit: boolean; choghadiyaFavourable: boolean }

/**
 * Score of a window that ALREADY clears every mandatory restriction (Bhagya's own ordering, not a classical grade). Out of 100:
 *   base       30  clears every mandatory restriction
 *   nakshatra  25  first-choice for the event (12 if only accepted, 0 if neither)
 *   weekday    15  first-choice weekday (6 if only accepted, 0 if neither)
 *   tithi      10  one of the event's favourable tithis (2, 3, 5, 7, 10, 11, 13 by default)
 *   paksha      8  Shukla, only where the event prefers it
 *   length      7  1 point per 25 minutes, up to 175
 *   quality     5  overlaps Abhijit Muhurat (3), starts in a favourable Choghadiya: Amrit, Shubh or Labh (2)
 * The label is the score as a share of the best this event can reach: Excellent from 85%, Good from 65%, otherwise Conditional.
 * Ties are broken by the earlier date, then the earlier start.
 */
export const scoreWindow = (rule: EventRule, weekdayIndex: number, l: Limbs, minutes: number, extras: Extras = { abhijit: false, choghadiyaFavourable: false }) => {
  const parts: { label: string; points: number }[] = [{ label: "Clears every mandatory restriction for this event", points: 30 }];
  const nakBest = rule.nakshatras.best.includes(l.nakshatra.name), nakGood = rule.nakshatras.good.includes(l.nakshatra.name);
  parts.push({ label: nakBest ? `${l.nakshatra.name}: a first-choice nakshatra` : nakGood ? `${l.nakshatra.name}: an accepted nakshatra` : `${l.nakshatra.name}: not in this event's nakshatra lists`, points: nakBest ? 25 : nakGood ? 12 : 0 });
  const wdBest = rule.weekdays.best.includes(weekdayIndex), wdOk = rule.weekdays.ok.includes(weekdayIndex);
  parts.push({ label: wdBest ? `${WEEKDAYS[weekdayIndex]}: a first-choice weekday` : wdOk ? `${WEEKDAYS[weekdayIndex]}: an accepted weekday` : `${WEEKDAYS[weekdayIndex]}: not a preferred weekday for this event`, points: wdBest ? 15 : wdOk ? 6 : 0 });
  const n = inWithin(l);
  const tithiGood = rule.tithis.allowed ? rule.tithis.allowed.includes(n) : (UNIVERSAL.favourableTithis as readonly number[]).includes(n);
  parts.push({ label: tithiGood ? `${tithiName(l.paksha, n).name}: a favourable tithi` : `${tithiName(l.paksha, n).name}: not among the favourable tithis`, points: tithiGood ? 10 : 0 });
  if (rule.shuklaPreferred) parts.push({ label: l.paksha === "shukla" ? "Shukla paksha" : "Krishna paksha (Shukla is preferred)", points: l.paksha === "shukla" ? 8 : 0 });
  parts.push({ label: "Length of the window", points: Math.min(7, Math.floor(Math.min(minutes, 175) / 25)) });
  if (extras.abhijit) parts.push({ label: "Overlaps Abhijit Muhurat", points: 3 });
  if (extras.choghadiyaFavourable) parts.push({ label: "Starts in a favourable Choghadiya", points: 2 });
  const score = parts.reduce((a, p) => a + p.points, 0);
  const max = 100 - (rule.shuklaPreferred ? 0 : 8);
  const ratio = score / max;
  return { score, max, label: (ratio >= 0.85 ? "Excellent" : ratio >= 0.65 ? "Good" : "Conditional") as MuhuratWindow["label"], parts };
};

/* ---------------- windows ---------------- */

const bisect = (lo: Date, hi: Date, okAt: (t: Date) => boolean): Date => {
  // lo and hi differ in suitability; return the first instant (to the second) on hi's side of the flip.
  const loOk = okAt(lo);
  let a = lo.getTime(), b = hi.getTime();
  while (b - a > 1000) {
    const mid = Math.floor((a + b) / 2);
    if (okAt(new Date(mid)) === loOk) a = mid; else b = mid;
  }
  return new Date(b);
};

const panchangValues = (l: Limbs): PanchangValues => ({
  tithi: tithiName(l.paksha, inWithin(l)).name,
  paksha: l.paksha === "shukla" ? "Shukla" : "Krishna",
  nakshatra: l.nakshatra.name,
  pada: l.nakshatra.pada,
  yoga: l.yoga,
  karana: l.karana,
});

const KEYS: { label: string; of: (l: Limbs) => string }[] = [
  { label: "Tithi", of: (l) => `${l.paksha}-${inWithin(l)}` },
  { label: "Nakshatra", of: (l) => l.nakshatra.name },
  { label: "Yoga", of: (l) => l.yoga },
  { label: "Karana", of: (l) => l.karana },
];
const display = (label: string, l: Limbs) => (label === "Tithi" ? tithiName(l.paksha, inWithin(l)).name : label === "Nakshatra" ? l.nakshatra.name : label === "Yoga" ? l.yoga : l.karana);

const changesWithin = (start: Date, end: Date, tz: string): string[] => {
  const out: string[] = [];
  for (const k of KEYS) {
    let prev = limbsAt(start);
    for (let t = start.getTime() + SAMPLE_MIN * MIN; ; t += SAMPLE_MIN * MIN) {
      const at = new Date(Math.min(t, end.getTime()));
      const cur = limbsAt(at);
      if (k.of(cur) !== k.of(prev)) {
        const flip = bisect(new Date(at.getTime() - SAMPLE_MIN * MIN), at, (x) => k.of(limbsAt(x)) === k.of(prev));
        out.push(`${k.label} ${display(k.label, prev)} until ${hm(tz, flip)}, then ${display(k.label, cur)}`);
      }
      prev = cur;
      if (at.getTime() >= end.getTime()) break;
    }
  }
  return out;
};

const fmtPeriod = (label: string, p: Period, tz: string): AvoidedPeriod => ({ label, startLocal: hm(tz, p.start), endLocal: hm(tz, p.end) });

const whyLines = (rule: EventRule, weekdayIndex: number, l: Limbs, w: { tithiChanged: boolean; festivals: Festival[]; personal: MuhuratWindow["personal"]; choghadiya: string | null; abhijit: boolean }): string[] => {
  const n = inWithin(l);
  const tn = tithiName(l.paksha, n).name;
  const ev = rule.label.replace(" Muhurat", "").toLowerCase();
  const lines: string[] = [];
  const nakBest = rule.nakshatras.best.includes(l.nakshatra.name), nakGood = rule.nakshatras.good.includes(l.nakshatra.name);
  lines.push(nakBest ? `Nakshatra ${l.nakshatra.name} is a first-choice nakshatra for ${ev}.` : nakGood ? `Nakshatra ${l.nakshatra.name} is an accepted nakshatra for ${ev}.` : `Nakshatra ${l.nakshatra.name} is not on this event's nakshatra lists, and is not one of the harsh nakshatras that are excluded.`);
  const tithiGood = rule.tithis.allowed ? rule.tithis.allowed.includes(n) : (UNIVERSAL.favourableTithis as readonly number[]).includes(n);
  lines.push(tithiGood ? `${l.paksha === "shukla" ? "Shukla" : "Krishna"} ${tn} is one of the tithis this tradition favours for it.` : `${tn} is not a Rikta tithi (4, 9, 14) and is not Amavasya, but it is not among the favoured tithis either.`);
  const wdBest = rule.weekdays.best.includes(weekdayIndex), wdOk = rule.weekdays.ok.includes(weekdayIndex);
  lines.push(`${WEEKDAYS[weekdayIndex]} is ${wdBest ? "a first-choice" : wdOk ? "an accepted" : "not a preferred"} weekday.`);
  lines.push(`Yoga ${l.yoga} and the ${l.karana} karana are not among the avoided ones.`);
  lines.push("The window lies outside Rahu Kalam, Yamaganda and Gulika Kalam for this place and date.");
  if (rule.avoid.panchak) lines.push("The Moon is outside Panchak, which this event tradition avoids.");
  if (w.abhijit) lines.push("The window overlaps Abhijit Muhurat.");
  if (w.choghadiya) lines.push(`The window starts in ${w.choghadiya} Choghadiya.`);
  if (w.personal?.tara) lines.push(`Tara Bala: your ${w.personal.tara.name} tara (${w.personal.tara.number}) is favourable.`);
  if (w.personal?.chandra) lines.push(`Chandra Bala: the Moon is in the ${w.personal.chandra.house}th house from your birth Moon sign, which is favourable.`);
  if (w.tithiChanged) lines.push("The tithi changes inside this window; both tithis are suitable.");
  if (w.festivals.length) lines.push(`${w.festivals.map((f) => f.name).join(", ")} is observed on this date. The event rules were applied as usual: a festival day is not treated as auspicious or inauspicious by itself.`);
  return lines;
};

/* ---------------- search ---------------- */

/** The rule profile in three groups: what removes a time, what ranks it, what only adds quality. Built from the rule data, never typed by hand. */
export const ruleProfile = (rule: EventRule, req?: Pick<MuhuratRequest, "preferences" | "personal">): RuleProfile => {
  const wd = (a: number[]) => a.map((d) => WEEKDAYS[d]).join(", ");
  const mandatory: string[] = [];
  mandatory.push(rule.mandatory.tithi && rule.tithis.allowed ? `Tithi (within each paksha) must be one of: ${rule.tithis.allowed.join(", ")}; Amavasya is excluded.` : `Rikta tithis (${(rule.tithis.avoid ?? UNIVERSAL.defaultAvoidTithis).join(", ")}) and Amavasya are excluded.`);
  mandatory.push(rule.mandatory.nakshatra ? `Nakshatra must be one of: ${[...rule.nakshatras.best, ...rule.nakshatras.good].join(", ")}.` : rule.restricted.nakshatras.length ? `The harsh (Ugra and Tikshna) nakshatras are excluded: ${rule.restricted.nakshatras.join(", ")}.` : "No nakshatra is excluded outright.");
  if (rule.restricted.weekdays.length) mandatory.push(`Excluded weekdays: ${wd(rule.restricted.weekdays)}.`);
  mandatory.push(`Yogas excluded: ${UNIVERSAL.avoidYogas.join(", ")}.`, "Vishti (Bhadra) karana is excluded.", "Rahu Kalam, Yamaganda and Gulika Kalam are excluded.");
  const seasons = [rule.avoid.kharmas && "Kharmas (Sun in sidereal Dhanu or Meena)", (rule.avoid.panchak || (rule.id === "travel" && req?.preferences?.direction === "South")) && "Panchak", rule.avoid.adhika && "Adhika masa", rule.avoid.chaturmas && "Chaturmas", rule.avoid.pitruPaksha && "Pitru Paksha", ...rule.avoid.asta.map((p) => `${p === "Venus" ? "Shukra" : "Guru"} asta (combustion)`)].filter(Boolean) as string[];
  mandatory.push(seasons.length ? `Seasonal and planetary restrictions: ${seasons.join(", ")}.` : "No seasonal restriction applies to this event.");
  if (rule.id === "travel" && req?.preferences?.direction) mandatory.push(`Dishashool for ${req.preferences.direction} is excluded.`);
  if (req?.personal) {
    if (req.personal.natal.nakshatraIndex != null) mandatory.push("Tara Bala: the 3rd, 5th and 7th taras from your birth nakshatra are excluded.");
    if (req.personal.natal.signIndex != null) mandatory.push("Chandra Bala: Moon in the 2nd, 4th, 5th, 8th, 9th or 12th house from your birth Moon sign is excluded.");
  }
  const preferred: string[] = [];
  if (!rule.mandatory.nakshatra) preferred.push(`Nakshatra, first choice: ${rule.nakshatras.best.join(", ")}; also accepted: ${rule.nakshatras.good.join(", ")}.`);
  if (!rule.mandatory.tithi) preferred.push(`Favourable tithis: ${(rule.tithis.allowed ?? UNIVERSAL.favourableTithis).join(", ")}.`);
  else preferred.push("Within the allowed tithis, the favourable ones rank higher.");
  if (rule.mandatory.nakshatra) preferred.push(`Within the allowed nakshatras, first-choice ranks above accepted: ${rule.nakshatras.best.join(", ")}.`);
  preferred.push(`Weekday, first choice: ${wd(rule.weekdays.best)}; also accepted: ${rule.weekdays.ok.length ? wd(rule.weekdays.ok) : "none"}.`);
  if (rule.shuklaPreferred) preferred.push("Shukla paksha ranks above Krishna paksha.");
  const quality = ["Longer windows rank higher (up to about three hours).", "Overlap with Abhijit Muhurat.", "Starting in a favourable Choghadiya (Amrit, Shubh, Labh)."];
  return { id: rule.id, label: rule.label, tradition: rule.tradition, confidence: rule.confidence, mandatory, preferred, quality, reviewNotes: rule.reviewNotes };
};

export const describeRules = (rule: EventRule, prefs?: MuhuratRequest["preferences"], relaxed = false): string[] => {
  const p = ruleProfile(rule, { preferences: prefs, personal: null });
  const out = [...p.mandatory.map((m) => `Required: ${m}`), ...p.preferred.map((m) => `Preferred: ${m}`)];
  if (!relaxed) {
    if (prefs?.weekdays?.length) out.push(`Your weekday filter: ${prefs.weekdays.map((d) => WEEKDAYS[d]).join(", ")}.`);
    if (prefs?.timeOfDay && prefs.timeOfDay !== "any") out.push(`Your time of day filter: ${prefs.timeOfDay}.`);
  } else out.push("Your own weekday and time-of-day filters were set aside for this result. Every required restriction above still applies.");
  return out;
};

/** What would have to be different, in words, for each kind of failing condition. Never suggests changing the event rules. */
export const needsFor = (rule: EventRule, reasons: string[]): string[] => {
  const out = new Set<string>();
  const wd = (a: number[]) => a.map((d) => WEEKDAYS[d]).join(", ");
  for (const r of reasons) {
    if (/preferred weekdays/.test(r)) out.add("A weekday you have chosen (or drop your weekday filter).");
    else if (/restricted weekday/.test(r)) out.add("A weekday that is not restricted for this event.");
    else if (/harsh \(Ugra/.test(r)) out.add("The Moon outside the harsh nakshatras: " + rule.restricted.nakshatras.join(", ") + ".");
    else if (/Tara Bala/.test(r)) out.add("A time when the Moon is not in your 3rd, 5th or 7th tara.");
    else if (/Chandra Bala/.test(r)) out.add("A time when the Moon is in a favourable house (1, 3, 6, 7, 10, 11) from your birth Moon sign.");
    else if (/already passed/.test(r)) out.add("A later time today, or a later date.");
    else if (/Dishashool/.test(r)) out.add("A weekday on which your direction of travel is not Dishashool.");
    else if (/^Nakshatra .* not among/.test(r)) out.add("The Moon in an accepted nakshatra: " + [...rule.nakshatras.best, ...rule.nakshatras.good].join(", ") + ".");
    else if (/^Tithi/.test(r) || /Amavasya/.test(r)) out.add(rule.tithis.allowed ? "One of the accepted tithis (within each paksha): " + rule.tithis.allowed.join(", ") + ", and not Amavasya." : "A tithi other than the Rikta tithis (4, 9, 14) and Amavasya.");
    else if (/^Yoga/.test(r)) out.add("A yoga outside the nine avoided ones (" + UNIVERSAL.avoidYogas.join(", ") + ").");
    else if (/Vishti|Bhadra/.test(r)) out.add("A time outside Bhadra (Vishti karana).");
    else if (/Chaturmas/.test(r)) out.add("A date after Chaturmas ends, which is when Kartika Shukla Ekadashi (Prabodhini) ends.");
    else if (/Kharmas/.test(r)) out.add("A date when the Sun is not in sidereal Dhanu or Meena.");
    else if (/Adhika/.test(r)) out.add("A date outside the Adhika (extra) lunar month.");
    else if (/Pitru Paksha/.test(r)) out.add("A date outside Pitru Paksha.");
    else if (/combust/.test(r)) out.add("A date when " + (/Venus/.test(r) ? "Venus (Shukra)" : "Jupiter (Guru)") + " is no longer combust.");
    else if (/Panchak/.test(r)) out.add("A time when the Moon is outside Panchak.");
    else if (/Rahu Kalam|Yamaganda|Gulika/.test(r)) out.add("A time outside Rahu Kalam, Yamaganda and Gulika Kalam.");
    else if (/preferred time of day/.test(r)) out.add("A time of day that matches your preference.");
  }
  return [...out];
};

const flipBy = (lo: number, hi: number, same: (t: number) => boolean): number => {
  while (hi - lo > 1000) { const mid = Math.floor((lo + hi) / 2); if (same(mid)) lo = mid; else hi = mid; }
  return hi;
};

/** Splits the daytime wherever the set of failing conditions changes, and reports each condition's scope. */
const analyseDay = (times: Date[], fails: string[][], ctx: DayCtx, tz: string, sigAt: (t: number) => string): DayAnalysis => {
  const sig = fails.map((f) => [...f].sort().join("|"));
  const groups: { from: number; to: number; reasons: string[] }[] = [];
  for (let i = 0; i < times.length; i++) {
    const last = groups[groups.length - 1];
    if (last && sig[i] === sig[i - 1]) { last.to = times[i].getTime(); continue; }
    const from = i === 0 ? ctx.rise.getTime() : flipBy(times[i - 1].getTime(), times[i].getTime(), (t) => sigAt(t) === sig[i - 1]);
    if (last) last.to = from;
    groups.push({ from, to: times[i].getTime(), reasons: fails[i] });
  }
  groups[groups.length - 1].to = ctx.set.getTime();
  const intervals = groups.map((g) => ({ startLocal: hm(tz, ceilMinute(new Date(g.from))), endLocal: hm(tz, floorMinute(new Date(g.to))), reasons: [...g.reasons].sort() }));
  const all = new Set(intervals.flatMap((i) => i.reasons));
  const scopes = [...all].map((reason) => {
    const spans = intervals.filter((i) => i.reasons.includes(reason)).map((i) => ({ startLocal: i.startLocal, endLocal: i.endLocal }));
    return { reason, scope: (intervals.every((i) => i.reasons.includes(reason)) ? "whole day" : "part of the day") as "whole day" | "part of the day", spans };
  });
  scopes.sort((a, b) => (a.scope === b.scope ? 0 : a.scope === "whole day" ? -1 : 1));
  return { intervals, scopes, needs: [] };
};

/** Local time at which Chaturmas ends (the end of Kartika Shukla Ekadashi), searching forward from `date`. Null if it cannot be found. */
const chaturmasEnd = (req: MuhuratRequest, date: string): { local: string; date: string } | null => {
  const tz = req.place.timezone;
  for (let i = 0; i <= 200; i++) {
    const d = addDays(date, i);
    const w = sunTimes(req.place, d);
    if (!w) continue;
    const p = computePanchang({ localDate: d, time: null, place: req.place, allowFuture: true });
    const l = limbsAt(w.rise);
    const n = ((l.tithiNumber - 1) % 15) + 1;
    if (!p.masa.adhika && inChaturmas(p.masa.name, l.paksha, n)) continue;
    // Not in Chaturmas at this sunrise. The end falls between the previous sunrise and this one.
    const prev = sunTimes(req.place, addDays(d, -1));
    if (!prev) return null;
    const at = flipBy(prev.rise.getTime(), w.rise.getTime(), (t) => { const x = limbsAt(new Date(t)); return x.paksha === "shukla" && x.tithiNumber <= 11; });
    const e = new Date(at);
    const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(e);
    return { local: fmt, date: new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(e) };
  }
  return null;
};

/** What the engine actually looked at for this event: only things that were really evaluated are listed. */
export const describeEvaluated = (rule: EventRule, prefs?: MuhuratRequest["preferences"], personal?: PersonalProfile | null): string[] => {
  const out = ["Tithi and paksha", "Nakshatra", "Yoga", "Karana", "Vedic weekday (Vara), from local sunrise", "Sunrise, sunset, solar noon and day length at the event location", "Rahu Kalam", "Yamaganda", "Gulika Kalam", "Abhijit Muhurat", "Choghadiya", "Lagna (rising sign) intervals, shown but not used to include or exclude a time"];
  out.push("Bhadra (Vishti karana)");
  out.push("Hindu festivals and observances (information only)");
  if (rule.avoid.kharmas) out.push("Kharmas (the Sun's sidereal sign)");
  if (rule.avoid.panchak || (rule.id === "travel" && prefs?.direction === "South")) out.push("Panchak (the Moon from Dhanishta pada 3 to Revati)");
  if (rule.avoid.adhika || rule.avoid.chaturmas || rule.avoid.pitruPaksha) out.push("Hindu lunar month (Adhika masa" + (rule.avoid.chaturmas ? ", Chaturmas" : "") + (rule.avoid.pitruPaksha ? ", Pitru Paksha" : "") + ")");
  for (const p of rule.avoid.asta) out.push(`${p === "Venus" ? "Shukra" : "Guru"} (${p}) combustion, at every instant of the day`);
  if (rule.id === "travel" && prefs?.direction) out.push("Dishashool for the chosen direction");
  if (personal) out.push(...personal.evaluated);
  return out;
};

/* ---------------- result assembly ---------------- */

const methodologyFor = (rule: EventRule, req: MuhuratRequest, profile: RuleProfile, personal: PersonalProfile | null): Methodology => ({
  astronomy: "Sun and Moon positions are calculated astronomically with the astronomy-engine library (VSOP87 for the Sun, a truncated ELP/MPP02 series for the Moon; about one arcminute accuracy). Every Tithi, Nakshatra, Yoga and Karana boundary is found by bisection to the second and shown to the minute. No Panchang table is stored.",
  ayanamsa: "Lahiri (Chitrapaksha) ayanamsa, applied to every sidereal longitude.",
  convention: (CONVENTIONS.find((c) => c.id === (req.convention ?? DEFAULT_CONVENTION)) ?? CONVENTIONS[0]).label,
  location: `Calculated for ${req.place.name} (${req.place.latitude.toFixed(4)}°, ${req.place.longitude.toFixed(4)}°), time zone ${req.place.timezone}. Sunrise, sunset, Rahu Kalam, Yamaganda, Gulika Kalam, Abhijit, Choghadiya and lagna all follow this place, and every time shown is local to it. Your own browser or the server's time zone is not used.`,
  ruleProfile: `${profile.label}: ${profile.tradition}. ${rule.confidence === "consensus" ? "The core lists agree across the references consulted." : "No separate classical list was found for this event, so it follows the general Muhurta conventions."}`,
  personalization: personal
    ? `Personalized: ${personal.evaluated.join("; ")}.${personal.notEvaluated.length ? ` Not performed: ${personal.notEvaluated.join("; ")}.` : ""}`
    : "General Muhurat: no birth details were used, so nothing here is personalized to you.",
  disclaimer: "Traditional Muhurat rules differ between regions, communities and families. For an important ceremony, have the final time confirmed by your family priest or a qualified astrologer. A Muhurat is a traditional timing aid, not a guarantee of any outcome.",
});

const noResultFor = (req: MuhuratRequest, rule: EventRule, days: DayResult[], seasonNotes: string[], notes: string[], relaxedPreview: NoResult["relaxedPreview"]): NoResult => {
  const tally = new Map<string, { whole: number; part: number }>();
  for (const d of days) for (const sc of d.analysis?.scopes ?? []) {
    const e = tally.get(sc.reason) ?? { whole: 0, part: 0 };
    if (sc.scope === "whole day") e.whole++; else e.part++;
    tally.set(sc.reason, e);
  }
  const eliminators = [...tally.entries()].map(([reason, v]) => ({ reason, wholeDays: v.whole, partDays: v.part })).sort((a, b) => b.wholeDays - a.wholeDays || b.partDays - a.partDays).slice(0, 8);
  const seasonal = [...seasonNotes];
  for (const e of eliminators) if (/Kharmas|Adhika|Pitru Paksha|combust|Panchak/.test(e.reason) && e.wholeDays > 0 && !seasonal.some((x) => x.startsWith(e.reason.split(" (")[0]))) seasonal.push(`${e.reason}: it covers the whole daytime on ${e.wholeDays} of ${days.length} dates.`);
  const top = eliminators[0];
  const blockedBySeason = eliminators.filter((e) => /Kharmas|Adhika|Pitru Paksha|Chaturmas|combust/.test(e.reason)).sort((a, b) => b.wholeDays - a.wholeDays)[0];
  const mandatoryCount = [rule.mandatory.tithi, rule.mandatory.nakshatra].filter(Boolean).length + (rule.avoid.kharmas ? 1 : 0) + (rule.avoid.chaturmas ? 1 : 0) + rule.avoid.asta.length;
  const restrictiveness = blockedBySeason && blockedBySeason.wholeDays >= days.length / 2
    ? `${blockedBySeason.reason} on ${blockedBySeason.wholeDays} of ${days.length} dates examined. Nothing in this range can be suitable for ${rule.label.replace(" Muhurat", "").toLowerCase()} until it ends, whatever the other settings.`
    : `${rule.label} is a restrictive profile: ${mandatoryCount} of its conditions are mandatory.${top ? ` The most frequent obstacle was: ${top.reason}.` : ""} The times that remained each failed at least one required condition.`;
  return {
    daysExamined: days.length,
    eliminators,
    seasonal,
    restrictiveness,
    issues: notes.filter((n) => /no sunrise|skipped/i.test(n)),
    relaxedPreview,
  };
};

export const searchMuhurat = (req: MuhuratRequest): MuhuratResult => {
  const rule = EVENT_BY_ID[req.event];
  if (!rule) throw new MuhuratInputError("Unknown event.");
  const tz = req.place.timezone;
  const count = daysBetween(req.startDate, req.endDate) + 1;
  const days: DayResult[] = [];
  const notes: string[] = [];
  const festCal = new FestivalCalendar(req.place);
  const personal = req.personal ?? null;
  const appliedAll = ruleProfile(rule, req).mandatory;
  // A short search lists every disqualifier of every date, interval by interval. A long one keeps the cheaper day-level shortcut.
  const fullAnalysis = count <= 31;

  for (let i = 0; i < count; i++) {
    const date = addDays(req.startDate, i);
    const ctx = dayContext(rule, req, date, fullAnalysis);
    if ("noSun" in ctx) {
      days.push({ date, weekday: WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()], sunrise: null, sunset: null, windows: [], bestScore: 0, blockers: ["No sunrise or sunset could be calculated here on this date"], avoidedPeriods: [], abhijit: null, dayInfo: null, festivals: [], panchang: null, analysis: null });
      notes.push(`${date}: no sunrise or sunset could be calculated at this latitude, so the day was skipped.`);
      continue;
    }
    const avoidedPeriods = [fmtPeriod("Rahu Kalam", ctx.periods.rahuKalam, tz), fmtPeriod("Yamaganda", ctx.periods.yamaganda, tz), fmtPeriod("Gulika Kalam", ctx.periods.gulika, tz)];
    const festivals = festCal.on(date);
    const next = sunTimes(req.place, addDays(date, 1));
    const chog = choghadiyaFor(ctx.weekdayIndex, ctx.rise, ctx.set, next?.rise ?? null);
    const dayInfo: DayResult["dayInfo"] = {
      solarNoon: hm(tz, solarNoon(ctx.rise, ctx.set)),
      dayLengthMinutes: Math.round((ctx.set.getTime() - ctx.rise.getTime()) / MIN),
      nextSunrise: next ? hm(tz, next.rise) : null,
      choghadiya: chog.map((c) => ({ name: c.name, favourable: c.favourable, period: c.period, startLocal: hm(tz, c.start), endLocal: hm(tz, c.end) })),
    };
    const base: Omit<DayResult, "windows" | "bestScore" | "blockers" | "panchang" | "analysis"> = {
      date, weekday: WEEKDAYS[ctx.weekdayIndex], sunrise: hm(tz, ctx.rise), sunset: hm(tz, ctx.set), avoidedPeriods, festivals, dayInfo,
      abhijit: { startLocal: hm(tz, ctx.periods.abhijit.start), endLocal: hm(tz, ctx.periods.abhijit.end) },
    };
    if (ctx.dayFails.length && !fullAnalysis) {
      const whole = { startLocal: hm(tz, ceilMinute(ctx.rise)), endLocal: hm(tz, floorMinute(ctx.set)) };
      days.push({ ...base, windows: [], bestScore: 0, blockers: ctx.dayFails, panchang: null, analysis: { intervals: [{ ...whole, reasons: ctx.dayFails }], scopes: ctx.dayFails.map((reason) => ({ reason, scope: "whole day" as const, spans: [whole] })), needs: needsFor(rule, ctx.dayFails) } });
      continue;
    }

    const okAt = (t: Date) => evaluate(rule, ctx, t, tz).length === 0;
    const failCounts = new Map<string, number>();
    const times: Date[] = [];
    for (let t = ctx.rise.getTime(); t < ctx.set.getTime(); t += SAMPLE_MIN * MIN) times.push(new Date(t));
    times.push(ctx.set);
    const fails = times.map((t) => [...ctx.dayFails, ...evaluate(rule, ctx, t, tz)]);
    for (const f of fails) for (const r of f) failCounts.set(r, (failCounts.get(r) ?? 0) + 1);
    const ok = fails.map((f) => f.length === 0);

    const windows: MuhuratWindow[] = [];
    for (let a = 0; a < times.length; a++) {
      if (!ok[a]) continue;
      let b = a;
      while (b + 1 < times.length && ok[b + 1]) b++;
      // Every edge is rounded INWARD to a whole minute, including sunrise and sunset, so a window never shows a time outside what qualifies.
      const start = ceilMinute(a === 0 ? ctx.rise : bisect(times[a - 1], times[a], okAt));
      const end = floorMinute(b === times.length - 1 ? ctx.set : bisect(times[b], times[b + 1], okAt));
      a = b;
      const minutes = Math.round((end.getTime() - start.getTime()) / MIN);
      if (minutes < MIN_WINDOW_MIN) continue;
      const l = limbsAt(start);
      const changes = changesWithin(start, end, tz);
      const abhijit = start < ctx.periods.abhijit.end && end > ctx.periods.abhijit.start;
      const cg = chog.find((c) => c.period === "day" && start >= c.start && start < c.end) ?? null;
      const { score, max, label, parts } = scoreWindow(rule, ctx.weekdayIndex, l, minutes, { abhijit, choghadiyaFavourable: !!cg?.favourable });

      const n = inWithin(l);
      const nakBest = rule.nakshatras.best.includes(l.nakshatra.name), nakGood = rule.nakshatras.good.includes(l.nakshatra.name);
      const wdBest = rule.weekdays.best.includes(ctx.weekdayIndex), wdOk = rule.weekdays.ok.includes(ctx.weekdayIndex);
      const tithiGood = rule.tithis.allowed ? rule.tithis.allowed.includes(n) : (UNIVERSAL.favourableTithis as readonly number[]).includes(n);
      const met: string[] = [], missed: string[] = [];
      (nakBest ? met : nakGood ? met : missed).push(nakBest ? `First-choice nakshatra (${l.nakshatra.name})` : nakGood ? `Accepted nakshatra (${l.nakshatra.name})` : `Nakshatra ${l.nakshatra.name} is not on the event's lists`);
      (wdBest || wdOk ? met : missed).push(wdBest ? `First-choice weekday (${WEEKDAYS[ctx.weekdayIndex]})` : wdOk ? `Accepted weekday (${WEEKDAYS[ctx.weekdayIndex]})` : `${WEEKDAYS[ctx.weekdayIndex]} is not a preferred weekday`);
      (tithiGood ? met : missed).push(tithiGood ? `Favourable tithi (${tithiName(l.paksha, n).name})` : `${tithiName(l.paksha, n).name} is not a favoured tithi`);
      if (rule.shuklaPreferred) (l.paksha === "shukla" ? met : missed).push(l.paksha === "shukla" ? "Shukla paksha" : "Krishna paksha");

      let personalAt: MuhuratWindow["personal"] = null;
      if (personal) {
        const tara = personal.natal.nakshatraIndex != null ? taraOf(personal.natal.nakshatraIndex, l.nakshatra.index) : null;
        const house = personal.natal.signIndex != null ? chandraHouse(personal.natal.signIndex, SIGNS.indexOf(l.moonSign as (typeof SIGNS)[number])) : null;
        personalAt = { tara: tara ? { number: tara.number, name: tara.name, favourable: tara.ok } : null, chandra: house != null ? { house, favourable: GOOD_CHANDRA_HOUSES.includes(house) } : null };
      }
      windows.push({
        date, weekday: base.weekday, startLocal: hm(tz, start), endLocal: hm(tz, end), startUtc: start.toISOString(), endUtc: end.toISOString(),
        durationMinutes: minutes, score, maxScore: max, label, timezone: tz, scoreParts: parts, panchang: panchangValues(l), changes, avoidedPeriods,
        applied: appliedAll, preferences: { met, missed },
        lagna: lagnaIntervals(start, end, req.place.latitude, req.place.longitude).map((x) => ({ sign: x.sign, startLocal: hm(tz, x.start), endLocal: hm(tz, x.end) })),
        choghadiya: cg ? { name: cg.name, favourable: cg.favourable } : null,
        personal: personalAt,
        status: "suitable",
        observances: [...festivals.map((f) => f.name), ...(!ctx.panchakAvoid && (isPanchak(l) || isPanchak(limbsAt(end))) ? ["Panchak is running (not excluded for this event)"] : [])],
        why: whyLines(rule, ctx.weekdayIndex, l, { tithiChanged: changes.some((c) => c.startsWith("Tithi")), festivals, personal: personalAt && { tara: personalAt.tara?.favourable ? personalAt.tara : null, chandra: personalAt.chandra?.favourable ? personalAt.chandra : null }, choghadiya: cg?.favourable ? cg.name : null, abhijit }),
      });
    }
    windows.sort((x, y) => x.startUtc.localeCompare(y.startUtc)); // every window on a date, in time order
    const blockers = windows.length ? [] : [...failCounts.entries()].sort((x, y) => y[1] - x[1]).slice(0, 3).map(([r]) => r);
    let analysis: DayAnalysis | null = null;
    if (!windows.length) {
      analysis = analyseDay(times, fails, ctx, tz, (t) => [...ctx.dayFails, ...evaluate(rule, ctx, new Date(t), tz)].sort().join("|"));
      analysis.needs = needsFor(rule, analysis.scopes.map((x) => x.reason));
    }
    days.push({ ...base, windows, bestScore: windows.length ? Math.max(...windows.map((w) => w.score)) : 0, blockers, panchang: windows.length ? dayPanchang(req.place, date) : null, analysis });
  }

  const seasonNotes: string[] = [];
  const firstChaturmas = days.find((d) => d.analysis?.scopes.some((x) => /Chaturmas/.test(x.reason)));
  if (firstChaturmas) {
    const end = chaturmasEnd(req, firstChaturmas.date);
    seasonNotes.push(end ? "Chaturmas (Devshayani Ekadashi to Prabodhini Ekadashi) is in force. It ends when Kartika Shukla Ekadashi ends: " + end.local + " local time. Dates after that are free of this restriction." : "Chaturmas (Devshayani Ekadashi to Prabodhini Ekadashi) is in force; its end could not be calculated within a search window of 200 days.");
  }
  const kharmasDays = days.filter((d) => d.analysis?.scopes.some((x) => /Kharmas/.test(x.reason) && x.scope === "whole day")).length;
  if (kharmasDays) seasonNotes.push(`Kharmas (the Sun in sidereal Dhanu or Meena) covers ${kharmasDays} of the ${days.length} dates searched. It is a mandatory restriction for this event.`);

  const all = days.flatMap((d) => d.windows);
  // Rank by the share of the best possible score, so profiles with different maxima compare fairly.
  const best = [...all].sort((x, y) => y.score / y.maxScore - x.score / x.maxScore || x.startUtc.localeCompare(y.startUtc))[0] ?? null;
  const withWindows = days.filter((d) => d.windows.length);

  const profile = ruleProfile(rule, req);
  const relaxed = req.relaxPreferences === true;
  let relaxedPreview: NoResult["relaxedPreview"] = null;
  const hasFilters = !!(req.preferences?.weekdays?.length || (req.preferences?.timeOfDay && req.preferences.timeOfDay !== "any"));
  if (!best && hasFilters && !relaxed) {
    const r = searchMuhurat({ ...req, relaxPreferences: true });
    relaxedPreview = { windows: r.totals.windows, days: r.totals.daysWithWindows };
  }
  const noResult = best ? null : noResultFor(req, rule, days, seasonNotes, notes, relaxedPreview);
  const conv = CONVENTIONS.find((c) => c.id === (req.convention ?? DEFAULT_CONVENTION)) ?? CONVENTIONS[0];
  return {
    event: { id: rule.id, label: rule.label, confidence: rule.confidence, basis: rule.basis, limitations: rule.limitations },
    place: req.place,
    startDate: req.startDate,
    endDate: req.endDate,
    method: { ...METHOD, id: conv.id },
    evaluated: describeEvaluated(rule, req.preferences, personal),
    rules: describeRules(rule, req.preferences, relaxed),
    convention: { panchang: { id: conv.id, label: conv.label, note: conv.note }, festivals: FESTIVAL_CONVENTION, dayBoundary: "The Vedic day runs from local sunrise to the next local sunrise; times are local to the event place." },
    best,
    days,
    totals: { days: days.length, daysWithWindows: withWindows.length, windows: all.length, festivalDays: days.filter((d) => d.festivals.length).length },
    notes,
    seasonNotes,
    ruleProfile: profile,
    relaxed,
    personalization: { performed: !!personal && personal.evaluated.length > 0, natal: personal?.natal ?? null, evaluated: personal?.evaluated ?? [], notEvaluated: personal?.notEvaluated ?? [] },
    methodology: methodologyFor(rule, req, profile, personal),
    noResult,
  };
};

/* ---------------- cache ---------------- */

const resultCache = new Map<string, { at: number; value: MuhuratResult }>();
const CACHE_MS = 10 * 60_000;
const CACHE_MAX = 60;

/**
 * The same event, place, range, preferences and personal details give the same result for the rest of the local day, so a repeat
 * request (page refresh, the same search shared between people) is served from memory. The key holds only what the calculation reads:
 * nothing supplied by the browser is trusted as a Panchang value, and personal details are in the key but never stored elsewhere.
 */
export const searchMuhuratCached = (req: MuhuratRequest, now: Date = new Date()): MuhuratResult => {
  const key = JSON.stringify([req.event, req.place.latitude, req.place.longitude, req.place.timezone, req.startDate, req.endDate, req.preferences, req.relaxPreferences, req.convention, req.personal?.natal, todayAt(req.place.timezone, now), Math.floor(now.getTime() / CACHE_MS)]);
  const hit = resultCache.get(key);
  if (hit && now.getTime() - hit.at < CACHE_MS) return hit.value;
  const value = searchMuhurat({ ...req, now });
  if (resultCache.size >= CACHE_MAX) resultCache.delete(resultCache.keys().next().value as string);
  resultCache.set(key, { at: now.getTime(), value });
  return value;
};
