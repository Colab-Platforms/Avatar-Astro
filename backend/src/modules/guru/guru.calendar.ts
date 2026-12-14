/**
 * Today's Hindu calendar for the AI Guru, as calculated by panchang.today.ts. Only checked fields are used, and a missing
 * value is simply left out.
 */
export interface TodayCalendar {
  date: string;
  place: string;
  timezone: string;
  reckonedAtLocal: string;
  vara: string;
  paksha: "Shukla" | "Krishna";
  masa: string;
  tithi: { name: string; numberInPaksha: number; endsAtLocal: string };
  nakshatra: { name: string; pada: number };
  yoga: string;
  karana: string;
  sunrise: string | null;
  sunset: string | null;
  festivals: null;
  notes: string[];
}

const nonEmpty = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;

/** Accept the server reply only when the fields the guide relies on are really there. */
export function parseCalendar(raw: unknown): TodayCalendar | null {
  const p = raw as Partial<TodayCalendar> | null;
  if (!p || typeof p !== "object") return null;
  if (!nonEmpty(p.date) || !nonEmpty(p.vara) || (p.paksha !== "Shukla" && p.paksha !== "Krishna")) return null;
  if (!nonEmpty(p.tithi?.name) || !(Number(p.tithi?.numberInPaksha) >= 1 && Number(p.tithi?.numberInPaksha) <= 15)) return null;
  if (!nonEmpty(p.nakshatra?.name)) return null;
  return p as TodayCalendar;
}


/** The facts to show, as label/value pairs. A value that is not there is not listed. */
export function calendarFacts(c: TodayCalendar): { label: string; value: string }[] {
  const facts: { label: string; value: string }[] = [
    { label: "Tithi", value: c.tithi.name },
    { label: "Paksha", value: c.paksha },
    { label: "Nakshatra", value: c.nakshatra.name },
    { label: "Day", value: c.vara },
  ];
  if (nonEmpty(c.masa)) facts.push({ label: "Month", value: c.masa });
  if (nonEmpty(c.yoga)) facts.push({ label: "Yoga", value: c.yoga });
  if (nonEmpty(c.karana)) facts.push({ label: "Karana", value: c.karana });
  return facts;
}

