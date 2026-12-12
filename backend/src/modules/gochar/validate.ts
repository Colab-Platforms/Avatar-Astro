/**
 * Checks an AI-written horoscope against the verified facts it was given. The writer may only express those facts; any claim the
 * facts do not support is a violation and the reading is rejected (never stored, never shown).
 *
 * This is a deterministic guard against unsupported astrological claims (an invented Dasha, Yoga, Nakshatra, Rashi, house, retrograde
 * or date). It cannot judge whether the advice is wise or whether a sentence is a fair reading of a fact.
 */
import { PLANETS, type Planet } from "../gemstone/gemstone.catalogue.js";
import { NAKSHATRAS } from "../gemstone/analysis.js";
import { RASHIS } from "./rashi.js";
import type { VedicFacts } from "./facts.js";

const ALIASES: Record<Planet, string[]> = {
  Sun: ["sun", "surya"], Moon: ["moon", "chandra"], Mars: ["mars", "mangal"], Mercury: ["mercury", "budh"], Jupiter: ["jupiter", "guru", "brihaspati"],
  Venus: ["venus", "shukra"], Saturn: ["saturn", "shani"], Rahu: ["rahu"], Ketu: ["ketu"],
};

const word = (list: string[]) => new RegExp(`\\b(?:${list.join("|")})\\b`, "i");
const FORBIDDEN: [RegExp, string][] = [
  [word(["dasha", "mahadasha", "antardasha", "pratyantar\\w*", "bhukti", "vimshottari"]), "mentions a Dasha, which is not part of a general reading"],
  [word(["gajakesari", "gaja kesari", "raj yoga", "raja yoga", "dhana yoga", "budhaditya", "kemadruma", "neecha bhanga", "viparita", "mahapurusha", "malavya", "ruchaka", "hamsa yoga", "manglik", "mangal dosha", "kaal sarp\\w*", "kalsarp\\w*", "pitra dosh\\w*", "shadbala", "ashtakavarga", "navamsa"]), "names a Yoga, Dosha or technique that is not in the facts"],
  [word(["ascendant", "lagna", "rising sign", "natal", "your birth chart", "your kundali"]), "refers to a personal birth chart, which a general reading does not use"],
  [word(["tropical", "western", "sun sign", "aries", "taurus", "gemini", "cancer", "leo", "virgo", "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces", "uranus", "neptune", "pluto", "chiron", "trine", "sextile"]), "uses a Western sign name or concept (Vedic Rashi names only)"],
  [word(["guarantee[sd]?", "definitely will", "surely will", "certain to"]), "promises a guaranteed outcome"],
];
const SADE_SATI = /sade[\s-]*sati|sadesati|shani\s+panoti/i;
const DHAIYA = /dhaiy+a|kantaka|ashtama\s+shani|small\s+panoti/i;
const TIME = /\b\d{1,2}:\d{2}\b|\b\d{1,2}\s?(?:am|pm)\b/i;
const YEAR = /\b(?:19|20)\d{2}\b/;
const MONTH_NAMES = "January|February|March|April|May|June|July|August|September|October|November|December";
const DATE_A = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH_NAMES})\\b`, "gi");
const DATE_B = new RegExp(`\\b(${MONTH_NAMES})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, "gi");
const HOUSE = /\b(\d{1,2})(?:st|nd|rd|th)\s+(?:house|sign)\b/gi;

const sentences = (t: string) => t.split(/(?<=[.!?])\s+/);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
const mentioned = (s: string): Planet[] => PLANETS.filter((p) => word(ALIASES[p]).test(s));

export const validateAgainstFacts = (texts: string[], facts: VedicFacts): string[] => {
  const v = new Set<string>();
  const text = texts.join("\n");

  for (const [re, why] of FORBIDDEN) { const m = text.match(re); if (m) v.add(`"${m[0]}" ${why}`); }
  if (SADE_SATI.test(text) && !facts.saturn.sadeSati) v.add("mentions Sade Sati, which is not running for this Rashi");
  if (DHAIYA.test(text) && !facts.saturn.dhaiya) v.add("mentions Saturn's Dhaiya, which is not running for this Rashi");
  if (TIME.test(text)) v.add("states a clock time");
  if (YEAR.test(text)) v.add("states a year");

  // Nakshatras: only the ones the facts name.
  for (const n of NAKSHATRAS) if (word([n.replace(/ /g, "\\s+")]).test(text) && !facts.allowedNakshatras.includes(n)) v.add(`names the Nakshatra ${n}, which is not in the facts`);

  // Rashi names: this Rashi, plus the Rashis the facts place a graha in.
  const allowedRashi = new Set<string>([facts.rashi.name, ...facts.planets.map((p) => p.rashi), ...facts.events.flatMap((e) => [...e.detail.matchAll(/\b[A-Z][a-z]+\b/g)].map((m) => m[0]))]);
  for (const r of RASHIS) if (word([r.name, r.name === "Vrishchika" ? "vrischika" : r.name]).test(text) && !allowedRashi.has(r.name)) v.add(`names the Rashi ${r.name}, which is not in the facts`);

  // House numbers: only those the facts contain.
  const houses = new Set<number>([...facts.planets.map((p) => p.house), ...facts.events.flatMap((e) => (e.toHouse ? [e.toHouse] : []))]);
  for (const m of text.matchAll(HOUSE)) if (!houses.has(Number(m[1]))) v.add(`mentions the ${m[1]}th house, which is not in the facts`);

  // Retrograde / combust claims must be about a graha the facts say is so.
  const retroOk = new Set<Planet>([...facts.planets.filter((p) => p.retrograde).map((p) => p.planet), ...facts.events.filter((e) => e.kind === "station" && /retrograde/.test(e.detail)).map((e) => e.planet), ...facts.events.filter((e) => e.kind === "ingress" && /retrograde/.test(e.detail)).map((e) => e.planet)]);
  const combustOk = new Set<Planet>(facts.planets.filter((p) => p.combust).map((p) => p.planet));
  for (const s of texts.flatMap(sentences)) {
    if (/\b(?:retrograde|vakri|vakra|backward\s+motion)\b/i.test(s) && !/\bdirect|margi\b/i.test(s)) {
      const ps = mentioned(s);
      if (!ps.length || ps.some((p) => !retroOk.has(p))) v.add(`says a graha is retrograde where the facts do not: "${s.slice(0, 80)}"`);
    }
    if (/\bcombust\b/i.test(s)) {
      const ps = mentioned(s);
      if (!ps.length || ps.some((p) => !combustOk.has(p))) v.add(`says a graha is combust where the facts do not: "${s.slice(0, 80)}"`);
    }
  }

  // Dates: only the dates of events the facts contain, or the period's own dates.
  const dateOk = new Set<string>([...facts.events.map((e) => e.dateLabel.toLowerCase())]);
  const label = (d: string, mon: string) => `${Number(d)} ${cap(mon)}`.toLowerCase();
  const periodDates = new Set<string>();
  for (const key of [facts.period.start, facts.period.end]) periodDates.add(label(key.slice(8), MONTH_NAMES.split("|")[Number(key.slice(5, 7)) - 1]));
  for (const m of text.matchAll(DATE_A)) { const l = label(m[1], m[2]); if (!dateOk.has(l) && !periodDates.has(l)) v.add(`states the date ${m[0]}, which is not in the facts`); }
  for (const m of text.matchAll(DATE_B)) { const l = label(m[2], m[1]); if (!dateOk.has(l) && !periodDates.has(l)) v.add(`states the date ${m[0]}, which is not in the facts`); }

  return [...v];
};
