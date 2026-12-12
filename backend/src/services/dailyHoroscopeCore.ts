// Pure helpers for the daily horoscope (no database, no network) so they can be tested on their own.
export interface HoroscopeSections {
  overview: string; career: string; love: string; health: string; mood: string; opportunities: string; mindful: string; guidance: string;
  lucky?: { color?: string; number?: string };
}

const MAX = 700;
const str = (v: unknown, max = MAX): string | undefined => (typeof v === "string" && v.trim() ? v.replace(/\u0000/g, "").trim().slice(0, max) : undefined);

/** Accepts only a complete reading; the lucky details are kept only if the provider actually gave them. */
export function sanitizeSections(raw: any): HoroscopeSections | null {
  if (!raw || typeof raw !== "object") return null;
  const out = {
    overview: str(raw.overview), career: str(raw.career), love: str(raw.love), health: str(raw.health),
    mood: str(raw.mood), opportunities: str(raw.opportunities), mindful: str(raw.mindful), guidance: str(raw.guidance),
  };
  if (Object.values(out).some((v) => !v)) return null;
  const color = str(raw.lucky?.color, 30);
  const number = str(typeof raw.lucky?.number === "number" ? String(raw.lucky.number) : raw.lucky?.number, 12);
  return { ...(out as Omit<HoroscopeSections, "lucky">), ...(color || number ? { lucky: { ...(color ? { color } : {}), ...(number ? { number } : {}) } } : {}) };
}

