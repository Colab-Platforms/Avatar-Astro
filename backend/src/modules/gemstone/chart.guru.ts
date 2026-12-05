import { buildKundali, parseKundaliInput } from "./kundali.js";
import type { CentralProfile } from "../me/userProfile.js";

/**
 * Chart facts the AI Guru may use, calculated from the person's saved birth details. The result never contains the birth
 * date, time or place, and it carries no interpretation: meanings come only from reviewed knowledge base rules, which
 * are found through `factKey`.
 */
export interface GuruFact { factKey: string | null; text: string }

export type GuruChart =
  | { available: false; reason: "MISSING_DETAILS" }
  | { available: true; timeKnown: boolean; core: GuruFact[]; placements: GuruFact[]; notes: string[] };

const key = (...parts: (string | number)[]) => parts.join(":").toLowerCase();

export function guruChartFromProfile(profile: Pick<CentralProfile, "dateOfBirth" | "birthTime" | "birthTimeUnknown" | "birthPlace">, now = new Date()): GuruChart {
  const { dateOfBirth, birthTime, birthTimeUnknown, birthPlace } = profile;
  if (!dateOfBirth || !birthPlace) return { available: false, reason: "MISSING_DETAILS" };
  const timeUnknown = birthTimeUnknown || !birthTime;
  const k = buildKundali(parseKundaliInput({
    dateOfBirth,
    timeOfBirth: timeUnknown ? null : birthTime,
    timeUnknown,
    place: { name: birthPlace.name, latitude: birthPlace.latitude, longitude: birthPlace.longitude, timezone: birthPlace.timezone },
  }), now);

  const core: GuruFact[] = [];
  const notes: string[] = [];
  const luminary = (id: "moon" | "sun", label: string) => {
    const rashi = k[id].rashi;
    if (rashi) core.push({ factKey: key(id, "sign", rashi.sign), text: `${label}: ${rashi.name} (${rashi.sign})` });
    // A sign that changed during the birth date cannot be chosen without the time: both possibilities are stated.
    else notes.push(`${label} is not certain without a birth time: it changed on the birth date, so it is ${k[id].candidates.map((c) => `${c.name} (${c.sign})`).join(" or ")}.`);
  };
  luminary("moon", "Moon sign (Chandra Rashi, sidereal)");
  luminary("sun", "Sun sign (Surya Rashi, sidereal)");
  if (k.moon.nakshatra) core.push({ factKey: key("moon", "nakshatra", k.moon.nakshatra.name.replace(/\s+/g, "-")), text: `Birth nakshatra: ${k.moon.nakshatra.name}` });
  if (k.lagna) core.push({ factKey: key("lagna", "sign", k.lagna.rashi.sign), text: `Ascendant (Lagna): ${k.lagna.rashi.name} (${k.lagna.rashi.sign})` });
  if (k.dasha) {
    core.push({ factKey: key("dasha", k.dasha.mahadasha.lord), text: `Current Vimshottari Mahadasha: ${k.dasha.mahadasha.lord}` });
    core.push({ factKey: key("antardasha", k.dasha.antardasha.lord), text: `Current Antardasha: ${k.dasha.antardasha.lord}` });
  }
  const placements = (k.planets ?? []).map((p) => ({ factKey: key("planet", p.planet, "house", p.house), text: `${p.planet}: ${p.rashi.name} (${p.rashi.sign}), house ${p.house}` }));
  if (!k.timeKnown) notes.push("The birth time is not saved, so there is no ascendant, house or dasha.");
  return { available: true, timeKnown: k.timeKnown, core, placements, notes };
}
