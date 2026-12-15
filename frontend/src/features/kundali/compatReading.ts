/**
 * Love Compatibility reading: turns the ALREADY CALCULATED match result (Ashtakoota Kootas, doshas, Mangal check, and each
 * person's sidereal Moon / Venus sign) into plain-language text. Nothing here calculates astronomy and nothing is estimated.
 *
 * Rules (documented so the output is consistent and auditable):
 *  - The headline number is the unchanged Ashtakoota total out of 36. The screen may also show that same total as a share of
 *    36 (a percentage of Guna points, never a chance of success). No other score is created.
 *  - Each "relationship strength" is a QUALITATIVE level (strong / steady / growing) from the share of points earned in a fixed
 *    set of Kootas (AREAS below), using the same 0.75 / 0.4 cut-offs the earlier panel used. No numbers are shown for them.
 *  - Affection profiles come only from each person's Moon sign (what they need to feel emotionally secure) and Venus sign (how
 *    they show affection). They are tendencies from traditional rules, never a measure of how much someone loves.
 *  - Challenges come from Kootas that earned few points, a different Moon-sign element, doshas the engine reports as present
 *    and not cancelled, and a one-sided Mangal Dosha. Wording stays gentle: nothing predicts an outcome or guarantees anything.
 *
 * All wording lives in the `compatReading` block of the locale files and is read in the active language at the time of the call.
 */
import i18n from "@/i18n";
import type { KootaScore, MatchResult, PartialMatchResult } from "./types";

export type Level = "strong" | "steady" | "growing";
export type AreaId = "emotional" | "communication" | "attraction" | "understanding" | "harmony";

const tr = (key: string, values?: Record<string, string | number>): string => String(i18n.t(`compatReading.${key}`, values));

/** Which Kootas feed each area. Kept in one place so the mapping is explicit. */
export const AREAS: Record<AreaId, string[]> = {
  emotional: ["Bhakoot", "Gana", "Graha Maitri"],
  communication: ["Graha Maitri", "Vashya"],
  attraction: ["Yoni", "Vashya"],
  understanding: ["Graha Maitri", "Gana", "Tara"],
  harmony: ["Tara", "Nadi", "Varna"],
};
export const AREA_ORDER: AreaId[] = ["emotional", "communication", "attraction", "understanding", "harmony"];

const levelOf = (x: number): Level => (x >= 0.75 ? "strong" : x >= 0.4 ? "steady" : "growing");

export const areaShare = (kootas: KootaScore[], area: AreaId): number => {
  const parts = kootas.filter((k) => AREAS[area].includes(k.koota));
  const max = parts.reduce((s, k) => s + k.max, 0);
  return max ? parts.reduce((s, k) => s + k.score, 0) / max : 0;
};

export const areaTitle = (a: AreaId) => tr(`area.${a}.title`);
export const areaText = (a: AreaId, l: Level) => tr(`area.${a}.${l}`);

/* ---- Moon sign (what each person needs to feel emotionally secure) and Venus sign (how they show affection) ---- */
type SignId = string;
const ELEMENT: Record<SignId, "fire" | "earth" | "air" | "water"> = {
  Aries: "fire", Leo: "fire", Sagittarius: "fire", Taurus: "earth", Virgo: "earth", Capricorn: "earth",
  Gemini: "air", Libra: "air", Aquarius: "air", Cancer: "water", Scorpio: "water", Pisces: "water",
};
const SUPPORTIVE: Record<string, string> = { "fire-air": "x", "air-fire": "x", "earth-water": "x", "water-earth": "x" };

export interface AffectionProfile {
  name: string;
  /** Internal sign ids (used only to look up text and for the labels shown by the caller). */
  moonSign: string;
  venusSign: string | null;
  feels: string;
  needs: string;
  shows: string | null;
}

export const venusStyle = (sign: string | null): string | null => (sign && ELEMENT[sign] ? tr(`venus.${sign}`) : null);

export const affectionProfile = (name: string, moonSign: string, venusSign: string | null): AffectionProfile | null => {
  if (!ELEMENT[moonSign]) return null;
  const shows = venusStyle(venusSign);
  return { name, moonSign, venusSign: shows ? venusSign : null, feels: tr(`moon.${moonSign}.feels`), needs: tr(`moon.${moonSign}.needs`), shows };
};

export type ElementMatch = "same" | "supportive" | "different" | "unknown";
export const elementMatch = (a: string, b: string): ElementMatch => {
  const x = ELEMENT[a], y = ELEMENT[b];
  if (!x || !y) return "unknown";
  if (x === y) return "same";
  return SUPPORTIVE[`${x}-${y}`] ? "supportive" : "different";
};

export interface Reading {
  total: number;
  bandPlain: string;
  strengths: { id: AreaId; title: string; level: Level; text: string }[];
  strongest: AreaId[];
  toNurture: AreaId[];
  challenges: string[];
  patience: string[];
  guidance: string[];
  elementNote: string | null;
}

const bandPlainFor = (total: number) =>
  tr(`band.${total >= 32 ? "veryStrong" : total >= 25 ? "good" : total >= 18 ? "workable" : "patience"}`);

interface Signals {
  strengths: { id: AreaId; level: Level | null }[];
  /** Moon signs, only when certain. */
  moons: [string, string] | null;
  /** Doshas the engine reports as present and not cancelled. */
  doshas: string[];
  mangalOneSided: boolean;
}

const guidanceFor = ({ strengths, moons, doshas, mangalOneSided }: Signals, firstName: string, secondName: string) => {
  const names = { first: firstName, second: secondName };
  const challenges: string[] = [];
  const patience: string[] = [];
  const guidance: string[] = [];
  const growing = strengths.filter((x) => x.level === "growing");
  for (const s of growing) {
    patience.push(tr(`patienceArea.${s.id}`));
    guidance.push(tr(`guide.${s.id}`));
  }
  const em = moons ? elementMatch(moons[0], moons[1]) : "unknown";
  const elementNote: string | null = em === "unknown" ? null : tr(`element.${em}`, names);
  if (em === "different" && elementNote) challenges.push(elementNote);
  for (const name of doshas) challenges.push(tr(name === "Nadi Dosha" ? "challenge.nadi" : "challenge.bhakoot"));
  if (mangalOneSided) challenges.push(tr("challenge.mangal"));
  // "How a difference shows up" is kept separate from the strength text so nothing is repeated.
  for (const s of growing) challenges.push(tr(`misunderstand.${s.id}`));
  // With missing birth details some areas have no level. Nothing may then call the match easy, strong or free of difficulty.
  const incomplete = strengths.some((x) => x.level === null);
  if (!challenges.length) challenges.push(tr(incomplete ? "challenge.noneIncomplete" : "challenge.none"));

  guidance.push(tr("guidance.talk"));
  if (guidance.length < 3) guidance.push(tr(incomplete ? "guidance.appreciateIncomplete" : "guidance.appreciate"));
  if (!patience.length) patience.push(tr(incomplete ? "patience.noneIncomplete" : "patience.none"));
  return { challenges, patience, guidance, elementNote };
};

export const buildReading = (res: MatchResult, firstName: string, secondName: string): Reading => {
  const total = res.ashtakoota.total;
  const shares = AREA_ORDER.map((id) => ({ id, share: areaShare(res.ashtakoota.kootas, id) }));
  const strengths = shares.map(({ id, share }) => {
    const level = levelOf(share);
    return { id, title: areaTitle(id), level, text: areaText(id, level) };
  });
  const low = Math.min(...shares.map((s) => s.share));
  const strongest = shares.filter((s) => s.share >= 0.75).sort((x, y) => y.share - x.share).map((s) => s.id).slice(0, 2);
  const toNurture = low < 0.75 ? shares.filter((s) => s.share === low).map((s) => s.id).slice(0, 2) : [];
  const advice = guidanceFor(
    {
      strengths,
      moons: [res.ashtakoota.moons.a.sign, res.ashtakoota.moons.b.sign],
      doshas: res.ashtakoota.doshas.filter((d) => d.present && !d.cancelled).map((d) => d.name),
      mangalOneSided: res.mangal.a.present !== res.mangal.b.present,
    },
    firstName,
    secondName,
  );
  return { total, bandPlain: bandPlainFor(total), strengths, strongest, toNurture, ...advice };
};

/** Missing birth time or place: an area gets a level only if it is the same at every possible birth moment. */
export const buildPartialReading = (res: PartialMatchResult, firstName: string, secondName: string) => {
  const strengths = AREA_ORDER.map((id) => {
    const at = (k: "low" | "high") => levelOf(areaShare(res.kootas.map((x) => ({ koota: x.koota, max: x.max, score: x[k], a: "", b: "", note: "" })), id));
    const level: Level | null = at("low") === at("high") ? at("low") : null;
    return {
      id,
      title: areaTitle(id),
      level,
      text: level ? areaText(id, level) : tr("partial.unknownArea"),
    };
  });
  const certain = res.a.moonSigns.length === 1 && res.b.moonSigns.length === 1;
  const advice = guidanceFor(
    {
      strengths,
      moons: certain ? [res.a.moonSigns[0], res.b.moonSigns[0]] : null,
      doshas: res.doshas.filter((d) => d.status === "present").map((d) => d.name),
      mangalOneSided: !!res.a.mangal && !!res.b.mangal && res.a.mangal.present !== res.b.mangal.present,
    },
    firstName,
    secondName,
  );
  const { min, max } = res.total;
  const summary =
    min === max
      ? tr("partial.summaryExact", { first: firstName, second: secondName, total: min })
      : tr("partial.summaryRange", { first: firstName, second: secondName, min, max });
  return { min, max, summary, strengths, ...advice };
};

const joinAreas = (ids: AreaId[]) => {
  const [a, b] = ids.map((id) => areaTitle(id).toLowerCase());
  return b ? tr("summary.and", { a, b }) : a;
};
const sentence = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

export const summaryText = (r: Reading, first: string, second: string): string => {
  const parts = [tr("summary.total", { first, second, total: r.total, band: r.bandPlain })];
  if (r.strongest.length) parts.push(tr(r.strongest.length > 1 ? "summary.strongestMany" : "summary.strongestOne", { areas: joinAreas(r.strongest) }));
  if (r.toNurture.length) parts.push(sentence(tr(r.toNurture.length > 1 ? "summary.nurtureMany" : "summary.nurtureOne", { areas: joinAreas(r.toNurture) })));
  return parts.join(" ");
};
