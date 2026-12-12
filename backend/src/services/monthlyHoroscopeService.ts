/**
 * Monthly Vedic (sidereal, Lahiri) Rashi horoscope for the current Asia/Kolkata calendar month.
 *
 * Same verified pipeline as the daily and weekly readings (facts for the month: positions at 06:00 IST on the 1st, every sign ingress,
 * retrograde and direct station, Sade Sati / Dhaiya status). There is no monthly table yet, and the task forbade schema changes, so the
 * finished reading is kept in memory for the month: it survives repeat requests on one server process but not a restart, and two
 * server instances may word it differently. A `monthly_horoscopes` table (same shape as weekly_horoscopes) would fix both; that is a
 * migration and is proposed separately.
 */
import { OPENROUTER_MODEL } from "../config/aiModels.js";
import { HOROSCOPE_TIMEZONE, todayKey, type Sign } from "./dailyHoroscopeService.js";
import { HoroscopeUnavailableError } from "./horoscopeErrors.js";
import { parseRashi } from "../modules/gochar/rashi.js";
import { buildFacts, publicFacts, type PublicFacts } from "../modules/gochar/facts.js";
import { addDays } from "../modules/gochar/transit.js";
import { composeVerifiedReading, UnverifiedReadingError, type CallModel } from "../modules/gochar/vedicReading.js";
import { uncalculatedAstronomyClaims } from "./horoscopeChecks.js";
import { makeCallModel } from "./vedicAi.js";
import { sanitizeWeekly, HOROSCOPE_SYSTEM, type WeeklySections } from "./weeklyHoroscopeCore.js";

export type MonthlySections = WeeklySections;
export interface MonthlyHoroscope {
  sign: string;
  rashi: { key: string; name: string };
  facts: PublicFacts;
  monthStart: string; // YYYY-MM-01
  monthEnd: string;   // last day, YYYY-MM-DD
  timezone: string;
  system: typeof HOROSCOPE_SYSTEM;
  sections: MonthlySections;
  cached: boolean;
}

export class MonthlyInvalidResponseError extends HoroscopeUnavailableError {}

let callModel: CallModel = makeCallModel("Monthly horoscope", 1400);
export const __setMonthlyCallModelForTests = (fn: CallModel | null) => { callModel = fn ?? makeCallModel("Monthly horoscope", 1400); };

/** First and last day (YYYY-MM-DD) of the month containing the calendar date. */
export const monthRangeOf = (dateKey: string): { start: string; end: string } => {
  const start = `${dateKey.slice(0, 7)}-01`;
  const y = Number(dateKey.slice(0, 4)); const m = Number(dateKey.slice(5, 7));
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  return { start, end: addDays(next, -1) };
};

const memory = new Map<string, { sections: MonthlySections; model: string }>();
const inFlight = new Map<string, Promise<MonthlyHoroscope>>();

export async function getMonthlyHoroscope(sign: Sign, now: Date = new Date()): Promise<MonthlyHoroscope> {
  const { start, end } = monthRangeOf(todayKey(now));
  const facts = buildFacts(parseRashi(sign)!, "monthly", start, end);
  const make = (sections: MonthlySections, cached: boolean): MonthlyHoroscope => ({
    sign, rashi: { key: facts.rashi.key, name: facts.rashi.name }, facts: publicFacts(facts), monthStart: start, monthEnd: end, timezone: HOROSCOPE_TIMEZONE, system: HOROSCOPE_SYSTEM, sections, cached,
  });
  const key = `${sign}:${start}`;
  const hit = memory.get(key);
  if (hit) return make(hit.sections, true);
  const running = inFlight.get(key);
  if (running) return running;

  const job = (async () => {
    try {
      const { sections } = await composeVerifiedReading<MonthlySections>({ facts, callModel, parse: (raw) => { const r = sanitizeWeekly(raw); if (r) delete r.lucky; return r; }, extraChecks: (sections, f) => uncalculatedAstronomyClaims(sections, f) });
      for (const k of memory.keys()) if (!k.endsWith(`:${start}`)) memory.delete(k); // keep only the current month
      memory.set(key, { sections, model: OPENROUTER_MODEL });
      return make(sections, false);
    } catch (e) {
      if (e instanceof UnverifiedReadingError) { console.error("Monthly horoscope rejected:", e.message); throw new MonthlyInvalidResponseError("The horoscope provider returned a reading that could not be verified"); }
      throw e;
    }
  })().finally(() => inFlight.delete(key));
  inFlight.set(key, job);
  return job;
}
