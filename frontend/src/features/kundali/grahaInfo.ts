import type { HouseInfo } from "./types";

// Fixed, traditional facts about the nine grahas, and the graha drishti (aspects) of ONE planet read back from the server's
// per-house data. Aspects are never worked out here from where a label is drawn: they come only from `HouseInfo.aspectedBy`,
// which the server calculated (backend/src/modules/gemstone/houses.ts), so the chart and the explanation always agree.

export const GRAHA_ORDER = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"] as const;

export const GRAHA_SYMBOL: Record<string, string> = {
  Sun: "☉", Moon: "☽", Mars: "♂", Mercury: "☿", Jupiter: "♃", Venus: "♀", Saturn: "♄", Rahu: "☊", Ketu: "☋",
};

/** The name in Devanagari, the same in every UI language. */
export const GRAHA_DEVANAGARI: Record<string, string> = {
  Sun: "सूर्य", Moon: "चन्द्र", Mars: "मंगल", Mercury: "बुध", Jupiter: "गुरु", Venus: "शुक्र", Saturn: "शनि", Rahu: "राहु", Ketu: "केतु",
};

// Classical sign dignities (the same tables the server uses). Rahu and Ketu are left out because schools disagree on them.
const EXALTED: Record<string, string> = { Sun: "Aries", Moon: "Taurus", Mars: "Capricorn", Mercury: "Virgo", Jupiter: "Cancer", Venus: "Pisces", Saturn: "Libra" };
const DEBILITATED: Record<string, string> = { Sun: "Libra", Moon: "Scorpio", Mars: "Cancer", Mercury: "Pisces", Jupiter: "Capricorn", Venus: "Virgo", Saturn: "Aries" };
const OWN: Record<string, string[]> = {
  Sun: ["Leo"], Moon: ["Cancer"], Mars: ["Aries", "Scorpio"], Mercury: ["Gemini", "Virgo"], Jupiter: ["Sagittarius", "Pisces"],
  Venus: ["Taurus", "Libra"], Saturn: ["Capricorn", "Aquarius"],
};

export type Dignity = "exalted" | "debilitated" | "own" | null;

/** Sign-only dignity (exaltation is checked first, so Mercury in Virgo is exalted). */
export function signDignity(planet: string, sign: string): Dignity {
  if (EXALTED[planet] === sign) return "exalted";
  if (DEBILITATED[planet] === sign) return "debilitated";
  if (OWN[planet]?.includes(sign)) return "own";
  return null;
}

export interface DrishtiTarget {
  /** The house that receives the aspect. */
  house: number;
  /** Counted from the aspecting planet's house (7, or 3/4/5/8/9/10 for the special aspects). */
  aspect: number;
  /** Planets standing in that house: these receive a direct planet-to-planet aspect. */
  planets: string[];
  /** Of those planets, the ones that aspect the source house back (a mutual aspect). */
  mutual: string[];
}

export interface Drishti {
  planet: string;
  fromHouse: number;
  targets: DrishtiTarget[];
}

/**
 * Every house `planet` aspects in this chart, from the server's house data. Returns null when that data is missing (so the
 * caller says aspects are unavailable rather than guessing), and an empty target list when the planet casts none (Rahu and
 * Ketu under the convention the server uses).
 */
export function drishtiOf(planet: string, fromHouse: number, houses: HouseInfo[] | null | undefined): Drishti | null {
  if (!houses || houses.length !== 12) return null;
  const byHouse = new Map(houses.map((h) => [h.house, h]));
  const source = byHouse.get(fromHouse);
  const targets: DrishtiTarget[] = [];
  for (const h of houses) {
    const a = h.aspectedBy.find((x) => x.planet === planet);
    if (!a) continue;
    const planets = h.planets.filter((p) => p !== planet);
    const mutual = planets.filter((p) => source?.aspectedBy.some((x) => x.planet === p) ?? false);
    targets.push({ house: h.house, aspect: a.aspect, planets, mutual });
  }
  // Read in the order a person counts: the 3rd, 4th, 5th, 7th ... house from the planet.
  targets.sort((x, y) => x.aspect - y.aspect);
  return { planet, fromHouse, targets };
}
