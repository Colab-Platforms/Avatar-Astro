import type { VedicFacts } from "../modules/gochar/facts.js";

/**
 * Server-side horoscope checks (Vinayak's accuracy work), used together with the Vedic facts validator (modules/gochar/validate.ts).
 *
 * Two situations, kept apart:
 *  - A reading for which NOTHING astronomical was calculated (the older Sun-sign style) must not claim any: claimsPlanets().
 *  - A Vedic reading IS written from calculated Gochar facts, so naming the grahas is correct and is verified by the facts
 *    validator. Applying claimsPlanets() to it would reject every valid reading. For these, uncalculatedAstronomyClaims() keeps the
 *    same intent (no astronomical claim without a calculation) and only flags what the facts cannot support.
 */
const PLANET_CLAIM = /\b(mars|mercury|jupiter|venus|saturn|rahu|ketu|uranus|neptune|pluto|retrograde|full moon|new moon|eclipse)\b/i;

export const claimsPlanets = (sections: object): boolean =>
  Object.entries(sections).some(([k, v]) => k !== "lucky" && typeof v === "string" && PLANET_CLAIM.test(v));

/** Astronomical events that nothing in the Vedic engine's daily/weekly facts calculates. */
const ECLIPSE = /\beclipses?\b/i;
const FULL_MOON = /\bfull\s+moon\b/i;
const NEW_MOON = /\bnew\s+moon\b/i;
const OUTER_PLANET = /\b(uranus|neptune|pluto)\b/i;

/**
 * For a VEDIC reading: what it claims that the calculated facts do not support. Returns violations (empty = fine).
 *  - Eclipses are never calculated, so never allowed.
 *  - Outer planets are not part of Vedic Jyotish here, so never allowed.
 *  - "Full moon" / "new moon" only when the facts' own tithi says Purnima / Amavasya for that day.
 * Graha names, retrograde and combust claims are NOT judged here: the facts validator does that against the same facts.
 */
export const uncalculatedAstronomyClaims = (sections: object, facts: Pick<VedicFacts, "panchang">): string[] => {
  const text = Object.entries(sections).filter(([k, v]) => k !== "lucky" && typeof v === "string").map(([, v]) => v as string).join("\n");
  const tithi = facts.panchang?.tithi ?? "";
  const out: string[] = [];
  if (ECLIPSE.test(text)) out.push("mentions an eclipse, which is not calculated");
  if (OUTER_PLANET.test(text)) out.push("mentions an outer planet, which Vedic Jyotish here does not use");
  if (FULL_MOON.test(text) && !/purnima/i.test(tithi)) out.push("mentions a full moon, which the facts do not show for this reading");
  if (NEW_MOON.test(text) && !/amavasya/i.test(tithi)) out.push("mentions a new moon, which the facts do not show for this reading");
  return out;
};

const COLOURS = ["White", "Yellow", "Green", "Blue", "Red", "Orange", "Pink", "Cream", "Maroon"];

/**
 * The lucky colour and number come from the sign and period alone, never from the model. They are NOT a calculation, so the Vedic
 * horoscopes do not show them (lucky details appear only where they are supported by calculated or verified data); kept for callers
 * that still want a stable, clearly-labelled value.
 */
export function luckyFor(sign: string, period: string): { color: string; number: string } {
  let h = 0;
  for (const c of `${sign}:${period}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { color: COLOURS[h % COLOURS.length], number: String((Math.floor(h / COLOURS.length) % 9) + 1) };
}
