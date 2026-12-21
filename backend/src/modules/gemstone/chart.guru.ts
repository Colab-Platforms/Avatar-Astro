import { buildKundali, parseKundaliInput } from "./kundali.js";
import { DASHA_ORDER, DASHA_YEARS } from "./analysis.js";
import type { Sign } from "./gemstone.catalogue.js";
import type { CentralProfile } from "../me/userProfile.js";

/**
 * Chart facts the AI Guru may use, calculated from the person's saved birth details. The result never contains the birth
 * date, time or place, and it carries no interpretation: meanings come only from reviewed knowledge base rules, which
 * are found through `factKey`.
 */
export interface GuruFact { factKey: string | null; text: string }

export type GuruChart =
  | { available: false; reason: "MISSING_DETAILS" }
  | { available: true; timeKnown: boolean; core: GuruFact[]; placements: GuruFact[]; notes: string[]; lagnaSign?: Sign; positions?: { planet: string; house: number; sign: Sign }[] };

const key = (...parts: (string | number)[]) => parts.join(":").toLowerCase();

/** "Mar 2028" from "2028-03-14". */
const month = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
const YEAR_MS = 365.25 * 86_400_000;

/** The Vimshottari antardasha that follows the current one, with its dates. */
export function nextAntardasha(md: { lord: string; end: string }, ad: { lord: string; end: string }) {
  const order = DASHA_ORDER as readonly string[];
  const years = DASHA_YEARS as Record<string, number>;
  // The last antardasha of a mahadasha is followed by the first of the next one, which shares the next mahadasha's lord.
  const sameMd = ad.end < md.end;
  const mdLord = sameMd ? md.lord : order[(order.indexOf(md.lord) + 1) % 9];
  const lord = sameMd ? order[(order.indexOf(ad.lord) + 1) % 9] : mdLord;
  const end = new Date(Date.parse(`${ad.end}T00:00:00Z`) + ((years[mdLord] * years[lord]) / 120) * YEAR_MS).toISOString().slice(0, 10);
  return { lord, start: ad.end, end, newMahadasha: !sameMd };
}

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
    const { mahadasha: md, antardasha: ad } = k.dasha;
    const next = nextAntardasha(md, ad);
    core.push({ factKey: key("dasha", md.lord), text: `Current Vimshottari Mahadasha: ${md.lord} (${month(md.start)} to ${month(md.end)})` });
    core.push({ factKey: key("antardasha", ad.lord), text: `Current Antardasha: ${ad.lord} (${month(ad.start)} to ${month(ad.end)})` });
    core.push({
      factKey: key("antardasha", next.lord),
      text: `Next Antardasha: ${next.lord} (${month(next.start)} to ${month(next.end)})${next.newMahadasha ? `, the start of the ${next.lord} Mahadasha` : ""}`,
    });
  }
  const placements = (k.planets ?? []).map((p) => ({ factKey: key("planet", p.planet, "house", p.house), text: `${p.planet}: ${p.rashi.name} (${p.rashi.sign}), house ${p.house}` }));
  if (!k.timeKnown) notes.push("The birth time is not saved, so there is no ascendant, house or dasha.");
  const positions = (k.planets ?? []).map((p) => ({ planet: p.planet, house: p.house, sign: p.rashi.sign }));
  return { available: true, timeKnown: k.timeKnown, core, placements, notes, lagnaSign: k.lagna?.rashi.sign, positions };
}
