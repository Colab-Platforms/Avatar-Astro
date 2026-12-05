/** Checks for Sun-sign horoscopes: nothing astronomical is calculated for them, so a reading must not claim any. */
const PLANET_CLAIM = /\b(mars|mercury|jupiter|venus|saturn|rahu|ketu|uranus|neptune|pluto|retrograde|full moon|new moon|eclipse)\b/i;

export const claimsPlanets = (sections: object): boolean =>
  Object.entries(sections).some(([k, v]) => k !== "lucky" && typeof v === "string" && PLANET_CLAIM.test(v));

const COLOURS = ["White", "Yellow", "Green", "Blue", "Red", "Orange", "Pink", "Cream", "Maroon"];

/** The lucky colour and number come from the sign and period alone, never from the model. They are not a calculation. */
export function luckyFor(sign: string, period: string): { color: string; number: string } {
  let h = 0;
  for (const c of `${sign}:${period}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { color: COLOURS[h % COLOURS.length], number: String((Math.floor(h / COLOURS.length) % 9) + 1) };
}
