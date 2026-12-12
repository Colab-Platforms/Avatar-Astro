/**
 * Classical Vedic Gochar (transit) rules, counted from the Janma Rashi (the Moon sign): the house a transiting graha occupies
 * counted from that Rashi, whether the classical rule counts that house as favourable for that graha, and what the house stands for.
 *
 * Source convention: the standard "Gochar phala" tables (Phaladeepika / Brihat Parashara tradition). Sources differ for Rahu and Ketu
 * (3, 6, 10, 11 is the commonly quoted set, used here). Vedha (the obstruction rule between certain houses) is NOT applied.
 * These are traditional rules of thumb for reflection, not predictions.
 */
import type { Planet } from "../gemstone/gemstone.catalogue.js";

export const FAVOURABLE_HOUSES: Record<Planet, readonly number[]> = {
  Sun: [3, 6, 10, 11],
  Moon: [1, 3, 6, 7, 10, 11],
  Mars: [3, 6, 11],
  Mercury: [2, 4, 6, 8, 10, 11],
  Jupiter: [2, 5, 7, 9, 11],
  Venus: [1, 2, 3, 4, 5, 8, 9, 11, 12],
  Saturn: [3, 6, 11],
  Rahu: [3, 6, 10, 11],
  Ketu: [3, 6, 10, 11],
};

export const HOUSE_THEME: Record<number, string> = {
  1: "the self, health and general vitality",
  2: "money, family and speech",
  3: "effort, courage, siblings and short journeys",
  4: "home, comfort and peace of mind",
  5: "creativity, learning, children and joy",
  6: "daily work, health routines, competition and service",
  7: "partnerships, marriage and business partners",
  8: "sudden change, obstacles and hidden matters",
  9: "fortune, dharma, teachers and long journeys",
  10: "career, status and responsibilities",
  11: "gains, income, friends and fulfilment of wishes",
  12: "expenses, rest, solitude and foreign matters",
};

export const PLANET_THEME: Record<Planet, string> = {
  Sun: "vitality, confidence and authority",
  Moon: "mind, mood and emotional needs",
  Mars: "energy, drive and conflict",
  Mercury: "communication, trade and intellect",
  Jupiter: "growth, wisdom and guidance",
  Venus: "relationships, comfort and the arts",
  Saturn: "discipline, duty and delay",
  Rahu: "ambition, restlessness and the unconventional",
  Ketu: "detachment, introspection and letting go",
};

/** House (1-12) of a graha in `planetRashi`, counted from `fromRashi` (both sidereal sign indexes 0-11). */
export const houseFrom = (fromRashi: number, planetRashi: number): number => (((planetRashi - fromRashi) % 12) + 12) % 12 + 1;

export const isFavourable = (planet: Planet, house: number): boolean => FAVOURABLE_HOUSES[planet].includes(house);

export type SadeSatiPhase = "rising" | "peak" | "setting";
export type DhaiyaKind = "kantaka" | "ashtama";

/**
 * Saturn against the Moon sign. Sade Sati: Saturn in the 12th (rising), 1st (peak) or 2nd (setting) sign from the Moon sign.
 * Dhaiya (the "small" Panoti): Saturn in the 4th (Kantaka) or 8th (Ashtama) sign from the Moon sign.
 */
export const saturnStatus = (moonRashi: number, saturnRashi: number): { sadeSati: SadeSatiPhase | null; dhaiya: DhaiyaKind | null } => {
  const house = houseFrom(moonRashi, saturnRashi);
  return {
    sadeSati: house === 12 ? "rising" : house === 1 ? "peak" : house === 2 ? "setting" : null,
    dhaiya: house === 4 ? "kantaka" : house === 8 ? "ashtama" : null,
  };
};
