/**
 * Weekly Vedic (sidereal, Lahiri) Rashi horoscope: one stored reading per Rashi per Monday-Sunday week (Asia/Kolkata).
 *
 * Same pipeline as the daily reading: Vedic Gochar facts for the week (positions at 06:00 IST on Monday, sign ingresses, retrograde and
 * direct stations, Sade Sati / Dhaiya status) -> OpenRouter -> validation against those facts. A reading that makes an unsupported claim
 * is never stored. General Rashi-level guidance, not a personal birth-chart prediction.
 */
import prisma from "@root/prisma.js";
import { OPENROUTER_MODEL } from "../config/aiModels.js";
import { HOROSCOPE_TIMEZONE, todayKey, type Sign } from "./dailyHoroscopeService.js";
import { HoroscopeUnavailableError } from "./horoscopeErrors.js";
import { parseRashi } from "../modules/gochar/rashi.js";
import { buildFacts, publicFacts } from "../modules/gochar/facts.js";
import { composeVerifiedReading, UnverifiedReadingError, type CallModel } from "../modules/gochar/vedicReading.js";
import { uncalculatedAstronomyClaims } from "./horoscopeChecks.js";
import { makeCallModel } from "./vedicAi.js";

export { weekRangeOf, sanitizeWeekly, type WeeklySections, type WeeklyHoroscope } from "./weeklyHoroscopeCore.js";
import { weekRangeOf, sanitizeWeekly, HOROSCOPE_SYSTEM, type WeeklySections, type WeeklyHoroscope } from "./weeklyHoroscopeCore.js";

/** The provider answered, but not with a complete, verified weekly reading. Nothing is stored. */
export class WeeklyInvalidResponseError extends HoroscopeUnavailableError {}

let callModel: CallModel = makeCallModel("Weekly horoscope", 1200);
export const __setWeeklyCallModelForTests = (fn: CallModel | null) => { callModel = fn ?? makeCallModel("Weekly horoscope", 1200); };

const factsFor = (sign: Sign, start: string, end: string) => buildFacts(parseRashi(sign)!, "weekly", start, end);

export async function generateWeekly(sign: Sign, start: string, end: string): Promise<{ sections: WeeklySections; model: string }> {
  try {
    const { sections } = await composeVerifiedReading<WeeklySections>({
      facts: factsFor(sign, start, end), callModel, parse: (raw) => { const r = sanitizeWeekly(raw); if (r) delete r.lucky; return r; },
      extraChecks: (sections, f) => uncalculatedAstronomyClaims(sections, f), // runs after the facts validator; both must pass
    });
    return { sections, model: OPENROUTER_MODEL };
  } catch (e) {
    if (e instanceof UnverifiedReadingError) {
      console.error("Weekly horoscope rejected:", e.message);
      throw new WeeklyInvalidResponseError("The horoscope provider returned a reading that could not be verified");
    }
    throw e;
  }
}

const view = (sign: Sign, start: string, end: string, sections: WeeklySections, cached: boolean): WeeklyHoroscope => {
  const facts = factsFor(sign, start, end);
  return { sign, rashi: { key: facts.rashi.key, name: facts.rashi.name }, facts: publicFacts(facts), weekStart: start, weekEnd: end, timezone: HOROSCOPE_TIMEZONE, system: HOROSCOPE_SYSTEM, sections, cached };
};

const inFlight = new Map<string, Promise<WeeklyHoroscope>>();

export async function getWeeklyHoroscope(sign: Sign, now: Date = new Date()): Promise<WeeklyHoroscope> {
  const { start, end } = weekRangeOf(todayKey(now));
  const weekStart = new Date(`${start}T00:00:00Z`);
  const where = { sign_weekStart: { sign, weekStart } };

  const stored = await prisma.weeklyHoroscope.findUnique({ where });
  const storedSections = stored ? sanitizeWeekly(stored.content) : null;
  if (storedSections) return view(sign, start, end, storedSections, true);

  const key = `${sign}:${start}`;
  const running = inFlight.get(key);
  if (running) return running;

  const job = (async () => {
    const { sections, model } = await generateWeekly(sign, start, end);
    try {
      await prisma.weeklyHoroscope.create({ data: { sign, weekStart, content: sections as any, model } });
      return view(sign, start, end, sections, false);
    } catch (e: any) {
      if (e?.code === "P2002") {
        const winner = await prisma.weeklyHoroscope.findUnique({ where });
        const w = winner ? sanitizeWeekly(winner.content) : null;
        if (w) return view(sign, start, end, w, true);
      }
      throw e;
    }
  })().finally(() => inFlight.delete(key));
  inFlight.set(key, job);
  return job;
}
