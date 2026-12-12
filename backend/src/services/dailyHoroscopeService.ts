/**
 * Daily Vedic (sidereal, Lahiri) Rashi horoscope: one stored reading per Rashi per Asia/Kolkata calendar day.
 *
 * Pipeline: astronomical calculation (chart.engine) -> Vedic Gochar facts for the Rashi (modules/gochar) -> verified interpretation
 * context -> OpenRouter -> validation against those facts. The AI only expresses the supplied facts; a reading that makes any
 * claim the facts do not support is rejected and never stored. The first request for a Rashi on a given day generates it and stores it
 * in daily_horoscopes (key = the Rashi key, e.g. "mesha"); every later request that day returns the stored row.
 *
 * General Rashi-level reading (the Janma Rashi is the Moon sign): not a personal birth-chart prediction.
 */
import prisma from "@root/prisma.js";
import { OPENROUTER_MODEL } from "../config/aiModels.js";
import { DAILY_CHAT_TIMEZONE } from "../config/dailyChatLimit.js";
import { RASHI_KEYS, parseRashi, type RashiKey } from "../modules/gochar/rashi.js";
import { buildFacts, publicFacts, type PublicFacts } from "../modules/gochar/facts.js";
import { composeVerifiedReading, UnverifiedReadingError, type CallModel } from "../modules/gochar/vedicReading.js";
import { uncalculatedAstronomyClaims } from "./horoscopeChecks.js";
import { makeCallModel } from "./vedicAi.js";

export const HOROSCOPE_TIMEZONE = DAILY_CHAT_TIMEZONE; // Asia/Kolkata: the same product-wide "today" as the daily chat limit
/** The twelve Vedic Rashi keys ("mesha" ... "meena"). Kept under the old export names so existing imports still work. */
export const SIGNS = RASHI_KEYS;
export type Sign = RashiKey;

import { HoroscopeUnavailableError } from "./horoscopeErrors.js";
import { sanitizeSections, type HoroscopeSections } from "./dailyHoroscopeCore.js";
export { sanitizeSections, type HoroscopeSections };
export { HoroscopeUnavailableError };

export interface DailyHoroscope {
  sign: string;
  date: string;      // YYYY-MM-DD in Asia/Kolkata
  weekday: string;   // e.g. "Monday"
  timezone: string;
  system: "vedic-sidereal-gochar";
  rashi: { key: string; name: string };
  /** The calculated positions and events the reading was written from. */
  facts: PublicFacts;
  sections: HoroscopeSections;
  cached: boolean;
}

/** Accepts a Rashi key ("mesha") or an older sign id ("aries", mapped by position). */
export const parseSign = (raw: unknown): Sign | null => parseRashi(raw)?.key ?? null;

/** Today's calendar date (YYYY-MM-DD) in the horoscope timezone. */
export const todayKey = (now: Date = new Date()): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone: HOROSCOPE_TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

export const weekdayOf = (dateKey: string): string =>
  new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long" }).format(new Date(`${dateKey}T00:00:00Z`));

/** Test seam: the model call. Production uses OpenRouter. */
let callModel: CallModel = makeCallModel("Daily horoscope", 900);
export const __setCallModelForTests = (fn: CallModel | null) => { callModel = fn ?? makeCallModel("Daily horoscope", 900); };

const factsFor = (sign: Sign, dateKey: string) => buildFacts(parseRashi(sign)!, "daily", dateKey, dateKey);

async function generate(sign: Sign, dateKey: string): Promise<{ sections: HoroscopeSections; model: string; attempts: number }> {
  const facts = factsFor(sign, dateKey);
  try {
    const { sections, attempts } = await composeVerifiedReading<HoroscopeSections>({
      facts, callModel, parse: (raw) => { const r = sanitizeSections(raw); if (r) delete r.lucky; return r; },
      extraChecks: (sections, f) => uncalculatedAstronomyClaims(sections, f), // runs after the facts validator; both must pass
    });
    return { sections, model: OPENROUTER_MODEL, attempts };
  } catch (e) {
    if (e instanceof UnverifiedReadingError) {
      console.error("Daily horoscope rejected:", e.message);
      throw new HoroscopeUnavailableError("The horoscope provider returned a reading that could not be verified");
    }
    throw e;
  }
}

const view = (sign: Sign, dateKey: string, sections: HoroscopeSections, cached: boolean): DailyHoroscope => {
  const facts = factsFor(sign, dateKey);
  return { sign, date: dateKey, weekday: weekdayOf(dateKey), timezone: HOROSCOPE_TIMEZONE, system: "vedic-sidereal-gochar", rashi: { key: facts.rashi.key, name: facts.rashi.name }, facts: publicFacts(facts), sections, cached };
};

const inFlight = new Map<string, Promise<DailyHoroscope>>();

export async function getDailyHoroscope(sign: Sign, now: Date = new Date()): Promise<DailyHoroscope> {
  const dateKey = todayKey(now);
  const horoscopeDate = new Date(`${dateKey}T00:00:00Z`);
  const where = { sign_horoscopeDate: { sign, horoscopeDate } };

  const stored = await prisma.dailyHoroscope.findUnique({ where });
  const storedSections = stored ? sanitizeSections(stored.content) : null;
  if (storedSections) return view(sign, dateKey, storedSections, true);

  const key = `${sign}:${dateKey}`;
  const running = inFlight.get(key);
  if (running) return running;

  const job = (async () => {
    const { sections, model, attempts } = await generate(sign, dateKey);
    try {
      // Extra keys are ignored when reading back (sanitizeSections); they record how the stored text was produced.
      const content = { ...sections, _vedic: { version: 1, reference: factsFor(sign, dateKey).reference.instantUtc, attempts } };
      await prisma.dailyHoroscope.create({ data: { sign, horoscopeDate, content: content as any, model } });
      return view(sign, dateKey, sections, false);
    } catch (e: any) {
      // Another instance stored today's reading first: that one wins so everyone sees the same text.
      if (e?.code === "P2002") {
        const winner = await prisma.dailyHoroscope.findUnique({ where });
        const w = winner ? sanitizeSections(winner.content) : null;
        if (w) return view(sign, dateKey, w, true);
      }
      throw e;
    }
  })().finally(() => inFlight.delete(key));
  inFlight.set(key, job);
  return job;
}

/** Plain-text rendition kept for the saved-library view and any older client that reads `horoscope`. */
export const toPlainText = (s: HoroscopeSections): string =>
  [["Today's Overview", s.overview], ["Career & Finance", s.career], ["Love & Relationships", s.love], ["Health & Well-being", s.health],
    ["Energy & Mood", s.mood], ["Opportunities Today", s.opportunities], ["Be Mindful Of", s.mindful], ["Today's Guidance", s.guidance]]
    .map(([h, t]) => `${h}\n${t}`).join("\n\n");
