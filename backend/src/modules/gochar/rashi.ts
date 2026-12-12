/**
 * The twelve Rashis of the Vedic (sidereal) zodiac. Index 0 is Mesha, the sidereal sign that starts at 0 degrees of the Lahiri zodiac.
 * `sign` is the engine's internal sign id (the same index used by chart.engine.ts and kundali.ts); it is never shown to users.
 */
import { SIGNS, SIGN_LORD, type Planet, type Sign } from "../gemstone/gemstone.catalogue.js";

export const RASHI_KEYS = ["mesha", "vrishabha", "mithuna", "karka", "simha", "kanya", "tula", "vrishchika", "dhanu", "makara", "kumbha", "meena"] as const;
export type RashiKey = (typeof RASHI_KEYS)[number];

const NAMES = ["Mesha", "Vrishabha", "Mithuna", "Karka", "Simha", "Kanya", "Tula", "Vrishchika", "Dhanu", "Makara", "Kumbha", "Meena"] as const;
const ELEMENTS = ["Fire", "Earth", "Air", "Water"] as const;

export interface Rashi {
  index: number;
  key: RashiKey;
  name: string;
  sign: Sign;
  lord: Planet;
  element: (typeof ELEMENTS)[number];
}

export const RASHIS: readonly Rashi[] = RASHI_KEYS.map((key, index) => ({
  index, key, name: NAMES[index], sign: SIGNS[index], lord: SIGN_LORD[SIGNS[index]], element: ELEMENTS[index % 4],
}));

export const rashiAt = (index: number): Rashi => RASHIS[((index % 12) + 12) % 12];

/**
 * Accepts a Rashi key ("mesha"), the older sign ids the app has used in URLs ("aries") and the "vrischika" spelling.
 * Older ids map by position only (Aries is the first sidereal sign, Mesha): this is a name alias, not a date conversion.
 */
export const parseRashi = (raw: unknown): Rashi | null => {
  const s = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (!s) return null;
  if (s === "vrischika") return RASHIS[7];
  return RASHIS.find((r) => r.key === s || r.sign.toLowerCase() === s) ?? null;
};
