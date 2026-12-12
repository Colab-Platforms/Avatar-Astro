import type { TodayCalendar } from "../guru/guru.calendar.js";
import { SHLOKAS } from "../guru/shlokaCatalog.js";

/**
 * The daily reading: today's calculated calendar, one verse and one focus for the day. Every part comes from calculation or
 * stored text; no AI writes any of it, so it cannot invent a verse or a calendar fact. It is made once per user, day and
 * language and then served from the database.
 */
export interface DailyVerse {
  key: string;
  reference: string;
  devanagari: string;
  transliteration: string;
  meaning: string;
  /** "knowledge-base" for a reviewed, published entry; "built-in" for the app's own verse list. */
  origin: "knowledge-base" | "built-in";
  citation: string | null;
}

export interface DailyReading {
  day: string;
  calendar: {
    vara: string;
    paksha: "Shukla" | "Krishna";
    tithi: string;
    tithiNumber: number;
    nakshatra: string;
    masa: string;
    sunrise: string | null;
    sunset: string | null;
  } | null;
  verse: DailyVerse;
  /** Key of the day's focus; the page shows it in the user's language (innerVoice.daily.focus.<key>). */
  focus: "begin" | "build" | "complete" | "reflect" | "release" | "rest";
}

export interface PublishedVerse {
  key: string;
  citation: string | null;
  originalText: string | null;
  transliteration: string | null;
  meanings: Record<string, string>;
}

/** Days since 1970-01-01 for a "YYYY-MM-DD" date: the same number for everyone on that date. */
const dayNumber = (day: string): number => Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);

/**
 * The verse for a day. Published knowledge-base verses are used when there are any (reviewed text wins); otherwise the
 * built-in list. The choice turns over one verse per day.
 */
export function verseForDay(day: string, language: string, published: PublishedVerse[]): DailyVerse {
  const usable = published.filter((v) => v.originalText && (v.meanings[language] || v.meanings.en)).sort((a, b) => a.key.localeCompare(b.key));
  const n = dayNumber(day);
  if (usable.length) {
    const v = usable[((n % usable.length) + usable.length) % usable.length];
    return {
      key: v.key,
      reference: v.citation ?? v.key,
      devanagari: v.originalText!,
      transliteration: v.transliteration ?? "",
      meaning: v.meanings[language] || v.meanings.en,
      origin: "knowledge-base",
      citation: v.citation,
    };
  }
  const s = SHLOKAS[((n % SHLOKAS.length) + SHLOKAS.length) % SHLOKAS.length];
  return {
    key: s.id,
    reference: `${s.source}, ${s.reference}`,
    devanagari: s.devanagari,
    transliteration: s.transliteration,
    meaning: s.meaning,
    origin: "built-in",
    citation: null,
  };
}

/**
 * The day's focus from the Moon's phase: the bright half is for starting and building, the dark half for reflecting and
 * letting go, and the full and new Moon days for completing and resting. A traditional idea, offered for reflection.
 */
export function focusFor(paksha: "Shukla" | "Krishna", tithiNumber: number): DailyReading["focus"] {
  if (paksha === "Shukla") return tithiNumber === 15 ? "complete" : tithiNumber <= 5 ? "begin" : "build";
  return tithiNumber === 15 ? "rest" : tithiNumber <= 7 ? "reflect" : "release";
}

export function buildDailyReading(day: string, language: string, calendar: TodayCalendar | null, published: PublishedVerse[]): DailyReading {
  return {
    day,
    calendar: calendar
      ? {
          vara: calendar.vara,
          paksha: calendar.paksha,
          tithi: calendar.tithi.name,
          tithiNumber: calendar.tithi.numberInPaksha,
          nakshatra: calendar.nakshatra.name,
          masa: calendar.masa,
          sunrise: calendar.sunrise,
          sunset: calendar.sunset,
        }
      : null,
    verse: verseForDay(day, language, published),
    focus: calendar ? focusFor(calendar.paksha, calendar.tithi.numberInPaksha) : "reflect",
  };
}
