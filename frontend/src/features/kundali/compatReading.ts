/**
 * Love Compatibility reading: turns the ALREADY CALCULATED match result (Ashtakoota Kootas, doshas, Mangal check, and each
 * person's sidereal Moon / Venus sign) into plain-language text. Nothing here calculates astronomy and nothing is estimated.
 *
 * Rules (documented so the output is consistent and auditable):
 *  - The headline number is the unchanged Ashtakoota total out of 36. No other score or percentage is created.
 *  - Each "relationship strength" is a QUALITATIVE level (strong / steady / growing) from the share of points earned in a fixed
 *    set of Kootas (AREAS below), using the same 0.75 / 0.4 cut-offs the earlier panel used. No numbers are shown for them.
 *  - Affection profiles come only from each person's Moon sign (what they need to feel emotionally secure) and Venus sign (how
 *    they show affection). They are tendencies from traditional rules, never a measure of how much someone loves.
 *  - Challenges come from Kootas that earned few points, a different Moon-sign element, doshas the engine reports as present
 *    and not cancelled, and a one-sided Mangal Dosha. Wording stays gentle: nothing predicts an outcome or guarantees anything.
 */
import type { KootaScore, MatchResult, PartialMatchResult } from "./types";

export type Level = "strong" | "steady" | "growing";
export type AreaId = "emotional" | "communication" | "attraction" | "understanding" | "harmony";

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

const AREA_TEXT: Record<AreaId, { title: string; strong: string; steady: string; growing: string }> = {
  emotional: {
    title: "Emotional connection",
    strong: "Your Moon signs fit together easily, so feeling understood and safe with each other tends to come naturally.",
    steady: "There is a solid emotional base. Some moments may need a little more openness, but the bond has room to deepen.",
    growing: "You may process feelings quite differently. The bond grows through patience and by saying what you feel, rather than hoping it is guessed.",
  },
  communication: {
    title: "Communication",
    strong: "The rulers of your Moon signs are friendly, which usually means talking things through feels easy and natural.",
    steady: "Conversation generally works, though you may sometimes need to explain yourselves more than you expect to.",
    growing: "You may express and hear things in different ways. Slowing down, asking questions and checking what was meant helps a great deal.",
  },
  attraction: {
    title: "Attraction",
    strong: "There is a strong natural pull and a comfortable ease in closeness between you.",
    steady: "The attraction is real and can grow with time, shared experiences and attention to each other.",
    growing: "Attraction may build gradually rather than instantly. Time spent together and affection shown in small ways keeps it alive.",
  },
  understanding: {
    title: "Mutual understanding",
    strong: "Your temperaments and birth stars sit well together, so you tend to read each other's moods and intentions accurately.",
    steady: "You understand each other in many ways, and curiosity about the rest will take you further.",
    growing: "Your temperaments differ, so assumptions can slip in. Asking rather than guessing makes the difference.",
  },
  harmony: {
    title: "Relationship harmony",
    strong: "Your charts point to an easy shared rhythm, supportive for everyday life together.",
    steady: "Day to day life together is workable, and small routines you build as a couple will strengthen it.",
    growing: "Your daily rhythms and energy may not match automatically. Agreeing on routines and giving each other space helps you stay in step.",
  },
};

export const areaTitle = (a: AreaId) => AREA_TEXT[a].title;
export const areaText = (a: AreaId, l: Level) => AREA_TEXT[a][l];

/* ---- Moon sign (what each person needs to feel emotionally secure) and Venus sign (how they show affection) ---- */
type SignId = string;
const MOON: Record<SignId, { feels: string; needs: string }> = {
  Aries: { feels: "feels things quickly and directly, then moves on", needs: "honesty, room to act, and a partner who matches their energy" },
  Taurus: { feels: "feels steady, loyal and slow to change", needs: "calm, comfort and reliability they can trust" },
  Gemini: { feels: "works through feelings by talking and staying curious", needs: "conversation, lightness and variety" },
  Cancer: { feels: "feels deeply and cares protectively", needs: "emotional safety and gentle reassurance" },
  Leo: { feels: "feels warmly and generously", needs: "to feel appreciated, chosen and celebrated" },
  Virgo: { feels: "feels through care, attention and a wish to help", needs: "order, kindness and not being rushed" },
  Libra: { feels: "feels most settled when there is harmony and partnership", needs: "fairness, peace and a sense of balance together" },
  Scorpio: { feels: "feels intensely and privately", needs: "deep trust and honest emotional depth" },
  Sagittarius: { feels: "feels optimistic and open-hearted", needs: "freedom, honesty and shared adventure or meaning" },
  Capricorn: { feels: "feels seriously and opens up slowly", needs: "reliability, respect and a partner who follows through" },
  Aquarius: { feels: "feels independently and values friendship first", needs: "space, mental connection and being accepted as they are" },
  Pisces: { feels: "feels gently and absorbs the mood around them", needs: "tenderness, compassion and a calm emotional space" },
};
const VENUS: Record<SignId, string> = {
  Aries: "directly and passionately, often by taking the first step",
  Taurus: "through steady presence, touch, comfort and small thoughtful treats",
  Gemini: "through words, humour, messages and playful curiosity",
  Cancer: "by nurturing, looking after the home and offering emotional support",
  Leo: "generously, with warm gestures and by making their partner feel special",
  Virgo: "through practical help, thoughtful details and quiet attentiveness",
  Libra: "with charm, consideration and romantic, balanced gestures",
  Scorpio: "with devotion and intensity, giving their whole heart once they trust",
  Sagittarius: "with enthusiasm, honesty and by sharing adventures",
  Capricorn: "through loyalty, effort and dependable, long-term commitment",
  Aquarius: "as a friend first, through ideas, shared interests and respect for independence",
  Pisces: "tenderly and romantically, with imaginative, selfless gestures",
};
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

export const venusStyle = (sign: string | null): string | null => (sign ? VENUS[sign] ?? null : null);

export const affectionProfile = (name: string, moonSign: string, venusSign: string | null): AffectionProfile | null => {
  const m = MOON[moonSign];
  if (!m) return null;
  return { name, moonSign, venusSign: venusSign && VENUS[venusSign] ? venusSign : null, feels: m.feels, needs: m.needs, shows: venusSign && VENUS[venusSign] ? VENUS[venusSign] : null };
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

const BAND_PLAIN = (total: number) =>
  total >= 32 ? "a very strong traditional match" : total >= 25 ? "a good traditional match" : total >= 18 ? "a workable match with a solid base" : "a match that rewards patience and understanding";

const GUIDE: Record<AreaId, string> = {
  emotional: "Set aside regular time to share how you each really feel, without trying to fix it straight away.",
  communication: "When something matters, say it plainly and then ask your partner to say it back in their own words.",
  attraction: "Keep small gestures of affection and time together a priority, not just something for special days.",
  understanding: "Ask \"what do you need from me right now?\" more often than you assume the answer.",
  harmony: "Agree a few shared routines and also protect some time apart, so neither of you feels crowded or neglected.",
};
const PATIENCE: Record<AreaId, string> = {
  emotional: "One of you may need more reassurance, or more quiet, than the other expects. Patience with each other's emotional pace goes a long way.",
  communication: "Misunderstandings are more likely to come from different styles of speaking than from different intentions.",
  attraction: "Closeness may need to be built gradually. Go at the pace that feels comfortable for both of you.",
  understanding: "You may read the same situation differently. Give each other the benefit of the doubt before reacting.",
  harmony: "Daily habits and energy levels may not line up at first. Small compromises help you settle into a shared rhythm.",
};

/** How a difference in a "growing" area tends to show up. Kept separate from the strength text so nothing is repeated. */
const MISUNDERSTAND: Record<AreaId, string> = {
  emotional: "One of you may want to talk about a feeling while the other wants time first, and that can look like distance.",
  communication: "A short or blunt remark can be heard very differently from how it was meant.",
  attraction: "You may show and notice interest in different ways, so affection can go unnoticed.",
  understanding: "It is easy to assume the other person thinks as you do, and be surprised when they do not.",
  harmony: "Plans, rest and daily routines can become small points of friction.",
};

interface Signals {
  strengths: { id: AreaId; level: Level | null }[];
  /** Moon signs, only when certain. */
  moons: [string, string] | null;
  /** Doshas the engine reports as present and not cancelled. */
  doshas: string[];
  mangalOneSided: boolean;
}

const guidanceFor = ({ strengths, moons, doshas, mangalOneSided }: Signals, firstName: string, secondName: string) => {
  const challenges: string[] = [];
  const patience: string[] = [];
  const guidance: string[] = [];
  const growing = strengths.filter((x) => x.level === "growing");
  for (const s of growing) {
    patience.push(PATIENCE[s.id]);
    guidance.push(GUIDE[s.id]);
  }
  const em = moons ? elementMatch(moons[0], moons[1]) : "unknown";
  let elementNote: string | null = null;
  if (em === "different") {
    elementNote = `${firstName} and ${secondName} tend to process feelings at a different pace. Neither is wrong, and it can feel like a misunderstanding until you notice it.`;
    challenges.push(elementNote);
  } else if (em === "same") {
    elementNote = `${firstName} and ${secondName} share a similar emotional rhythm, which usually makes it easier to feel understood.`;
  } else if (em === "supportive") {
    elementNote = `${firstName} and ${secondName} have emotional styles that tend to complement each other.`;
  }
  for (const name of doshas) {
    challenges.push(
      name === "Nadi Dosha"
        ? "Traditional matching notes a difference in energy and wellbeing patterns here. It is not a verdict, and looking after your health and routines together helps."
        : "Traditional matching notes that your Moon signs sit in a position that can bring differing priorities around family and money. Talking openly about these early helps.",
    );
  }
  if (mangalOneSided) {
    challenges.push("Only one of the two charts has what tradition calls Mangal Dosha. It is one traditional factor, not a verdict. The Vedic details below explain it, and an astrologer can check the exceptions.");
  }
  for (const s of growing) challenges.push(MISUNDERSTAND[s.id]);
  // With missing birth details some areas have no level. Nothing may then call the match easy, strong or free of difficulty.
  const incomplete = strengths.some((x) => x.level === null);
  if (!challenges.length) challenges.push(incomplete
    ? "Without the missing birth details we cannot say where difficulties may lie. Every couple still has to keep listening to each other as life changes."
    : "Nothing stands out as a difficulty in what could be calculated. Every couple still has to keep listening to each other as life changes.");

  guidance.push("Treat this reading as a conversation starter: share with each other what resonated and what did not.");
  if (guidance.length < 3) guidance.push(incomplete
    ? "Make time to appreciate one thing about each other every day."
    : "Make time to appreciate one thing about each other every day. Appreciation keeps a strong match strong.");
  if (!patience.length) patience.push(incomplete
    ? "Stressful periods can strain any couple's communication. Be patient and kind with each other at those times."
    : "Even with an easy match, stressful periods can strain communication. Be patient and kind with each other at those times.");
  return { challenges, patience, guidance, elementNote };
};

export const buildReading = (res: MatchResult, firstName: string, secondName: string): Reading => {
  const total = res.ashtakoota.total;
  const shares = AREA_ORDER.map((id) => ({ id, share: areaShare(res.ashtakoota.kootas, id) }));
  const strengths = shares.map(({ id, share }) => {
    const level = levelOf(share);
    return { id, title: AREA_TEXT[id].title, level, text: AREA_TEXT[id][level] };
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
  return { total, bandPlain: BAND_PLAIN(total), strengths, strongest, toNurture, ...advice };
};

/** Missing birth time or place: an area gets a level only if it is the same at every possible birth moment. */
export const buildPartialReading = (res: PartialMatchResult, firstName: string, secondName: string) => {
  const strengths = AREA_ORDER.map((id) => {
    const at = (k: "low" | "high") => levelOf(areaShare(res.kootas.map((x) => ({ koota: x.koota, max: x.max, score: x[k], a: "", b: "", note: "" })), id));
    const level: Level | null = at("low") === at("high") ? at("low") : null;
    return {
      id,
      title: AREA_TEXT[id].title,
      level,
      text: level ? AREA_TEXT[id][level] : "This depends on the birth details that are missing, so we have not guessed it.",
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
      ? `${firstName} and ${secondName} score ${min} out of 36 in traditional Vedic matching. The score comes out the same for every birth time and place still possible from what you entered.`
      : `${firstName} and ${secondName} score somewhere between ${min} and ${max} out of 36. Some birth details are missing, so we show the range instead of picking one number.`;
  return { min, max, summary, strengths, ...advice };
};

const joinAreas = (ids: AreaId[]) => ids.map((a) => AREA_TEXT[a].title.toLowerCase()).join(" and ");
const sentence = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

export const summaryText = (r: Reading, first: string, second: string): string => {
  const parts = [`${first} and ${second} score ${r.total} out of 36 in traditional Vedic matching, which is ${r.bandPlain}.`];
  if (r.strongest.length) parts.push(r.strongest.length > 1 ? `Your strongest areas are ${joinAreas(r.strongest)}.` : `Your strongest area is ${joinAreas(r.strongest)}.`);
  if (r.toNurture.length) parts.push(`${sentence(joinAreas(r.toNurture))} ${r.toNurture.length > 1 ? "are" : "is"} where patience and care will help most.`);
  return parts.join(" ");
};
