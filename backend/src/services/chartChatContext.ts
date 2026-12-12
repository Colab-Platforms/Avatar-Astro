/**
 * The Vedic chart facts behind "chart chat". The server calculates the chart itself from the person's birth details (the same
 * sidereal / Lahiri engine as the Janma Kundali) and gives the model ONLY those facts: it never trusts sign names sent by the client.
 * Pure (no database, no network).
 */
import { buildKundali, parseKundaliInput, type KundaliResult } from "../modules/gemstone/kundali.js";

const rashi = (r: { name: string } | null | undefined) => r?.name ?? null;

export const describeLuminary = (label: string, l: KundaliResult["moon"]): string => {
  const nak = l.nakshatra ? `, Nakshatra ${l.nakshatra.name}${l.nakshatra.pada ? ` pada ${l.nakshatra.pada}` : ""} (lord ${l.nakshatra.lord})` : "";
  if (l.rashi) return `${label}: ${l.rashi.name}${l.degreeInSign != null ? ` at ${l.degreeInSign.toFixed(1)}°` : ""}${nak}`;
  return `${label}: uncertain without an exact birth time (could be ${l.candidates.map((c) => c.name).join(" or ")})`;
};

/** Plain-text list of the verified chart facts. */
export const vedicChartFacts = (k: KundaliResult): string => {
  const lines = [
    `Zodiac: Vedic (sidereal), Lahiri ayanamsa${k.method.ayanamsaDegrees != null ? ` ${k.method.ayanamsaDegrees.toFixed(2)}° (mean)` : ""}; houses: whole sign.`,
    `Birth: ${k.birth.dateOfBirth}${k.birth.timeOfBirth ? ` ${k.birth.timeOfBirth}` : " (time unknown)"}, ${k.birth.place}.`,
    describeLuminary("Janma Rashi (Chandra Rashi, the Moon sign)", k.moon),
    describeLuminary("Surya Rashi (the Sun's sign)", k.sun),
    k.lagna ? `Lagna (ascendant): ${rashi(k.lagna.rashi)} at ${k.lagna.degreeInSign.toFixed(1)}°, Nakshatra ${k.lagna.nakshatra.name} pada ${k.lagna.nakshatra.pada}.` : "Lagna: not calculated (no exact birth time).",
  ];
  if (k.planets) {
    lines.push("Grahas (sign, degree, house from the Lagna, Nakshatra):");
    for (const p of k.planets) lines.push(`- ${p.planet}: ${p.rashi.name} ${p.degreeInSign.toFixed(1)}°, house ${p.house}, ${p.nakshatra} pada ${p.pada}`);
  }
  if (k.dasha) lines.push(`Vimshottari Dasha now: Mahadasha ${k.dasha.mahadasha.lord} (${k.dasha.mahadasha.start} to ${k.dasha.mahadasha.end}), Antardasha ${k.dasha.antardasha.lord} (${k.dasha.antardasha.start} to ${k.dasha.antardasha.end}), Pratyantar ${k.dasha.pratyantardasha.lord} (${k.dasha.pratyantardasha.start} to ${k.dasha.pratyantardasha.end}).`);
  const p = k.panchang;
  lines.push(`Panchang at birth: tithi ${p.tithi.name} (${p.paksha}), Moon Nakshatra ${p.nakshatra.name} pada ${p.nakshatra.pada}, yoga ${p.yoga}, karana ${p.karana}, ${p.vara.name}.`);
  if (k.limitations.length) lines.push(`Limits: ${k.limitations.join(" ")}`);
  return lines.join("\n");
};

/** Throws the engine's own validation errors (missing birth place, bad date, unsupported latitude) so the caller can answer 400. */
export const buildChartChatContext = (birthData: unknown, question: string, now: Date = new Date()): { context: string; kundali: KundaliResult } => {
  const kundali = buildKundali(parseKundaliInput(birthData), now);
  const context = `Vedic birth chart (calculated by software; these are the ONLY astrological facts you may use):
${vedicChartFacts(kundali)}

Rules: answer only from the chart facts above. Name Rashis and Nakshatras by their Sanskrit names. Do not invent placements, Yogas, Dashas, transits or dates, and do not use Western sun-sign astrology. If the question needs something the facts do not contain (for example the Lagna when no birth time was given), say so plainly.

User's Question: ${question}

Answer helpfully and kindly, in simple language, as traditional Vedic guidance for reflection and never as a certain prediction.`;
  return { context, kundali };
};
