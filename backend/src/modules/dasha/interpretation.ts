/**
 * Dasha interpretation. Built ONLY from verified, backend-calculated facts (the Dasha timeline and the D1 / D9 chart the engine
 * produced). It never calculates a date, a position or a sequence, and it never promises an outcome: every statement is
 * a traditional reading of a planet's natural meaning and of the houses it owns or occupies in THIS chart. When the chart does not
 * link a period lord to a life area, the text says so instead of inventing a link.
 */
import type { KundaliResult } from "../gemstone/kundali.js";
import type { Planet } from "../gemstone/gemstone.catalogue.js";
import { dignityOf } from "../gemstone/analysis.js";
import type { CurrentDasha, DashaTimeline } from "./engine.js";

const PLANET_THEMES: Record<Planet, { nature: string; likes: string; watch: string }> = {
  Sun: { nature: "identity, authority, vitality and a sense of purpose", likes: "leadership, recognition and clear self-expression", watch: "ego clashes, pride and over-exertion" },
  Moon: { nature: "the mind, emotions, home, nurturing and public connection", likes: "emotional bonds, family, care for others and adaptability", watch: "mood swings, restlessness and over-sensitivity" },
  Mars: { nature: "energy, courage, drive, action and competition", likes: "initiative, hard work, sport, technical or practical effort", watch: "impatience, arguments and rushed decisions" },
  Mercury: { nature: "intellect, speech, learning, trade and skills", likes: "study, communication, business, writing and analysis", watch: "over-thinking, scattered focus and nervous strain" },
  Jupiter: { nature: "wisdom, growth, teachers, faith and good fortune in the traditional sense", likes: "learning, mentors, ethics, expansion and generosity", watch: "over-optimism, excess and complacency" },
  Venus: { nature: "relationships, comfort, art, values and enjoyment", likes: "partnerships, creativity, beauty, harmony and material comfort", watch: "indulgence, dependence on others and avoidance of effort" },
  Saturn: { nature: "discipline, duty, patience, structure and long-term work", likes: "steady effort, responsibility, simplicity and endurance", watch: "delay, heaviness, isolation and strain from over-work" },
  Rahu: { nature: "ambition, the unconventional, foreign or new things, and worldly desire", likes: "new fields, technology, travel and breaking old patterns", watch: "restlessness, confusion, shortcuts and unrealistic expectations" },
  Ketu: { nature: "detachment, introspection, spiritual interest and letting go", likes: "research, solitude, spiritual practice and simplifying life", watch: "withdrawal, indecision and a sense of loss of direction" },
};

const HOUSE_THEMES: Record<number, string> = {
  1: "self, body and personality", 2: "family, speech and savings", 3: "effort, courage, siblings and communication",
  4: "home, mother, comfort, property and inner peace", 5: "education, children, creativity and intelligence",
  6: "work routines, service, debts and health challenges", 7: "marriage, partnerships and business partners",
  8: "transformation, research, sudden change and shared resources", 9: "fortune, higher learning, teachers and dharma",
  10: "career, status and public duties", 11: "gains, income, networks and fulfilment of goals", 12: "expenses, foreign lands, rest and spiritual retreat",
};

const AREAS: { id: string; title: string; houses: number[]; focus: string }[] = [
  { id: "career", title: "Career and professional life", houses: [10, 6, 2], focus: "work, status and responsibilities" },
  { id: "finance", title: "Finance and wealth", houses: [2, 11, 5], focus: "income, savings and gains" },
  { id: "relationships", title: "Relationships and marriage", houses: [7, 5, 4], focus: "partnerships, family and emotional life" },
  { id: "education", title: "Education and personal development", houses: [4, 5, 9], focus: "learning, skills and growth" },
  { id: "health", title: "Health and wellbeing", houses: [1, 6, 8], focus: "general wellbeing and routines (not a medical statement)" },
  { id: "spiritual", title: "Spiritual growth and personal development", houses: [9, 12, 5], focus: "meaning, practice and inner growth" },
];

const REMEDIES: Record<Planet, string> = {
  Sun: "Traditionally: rising early, offering water to the Sun at sunrise, and respect for father figures and teachers; Sunday is the day associated with the Sun.",
  Moon: "Traditionally: a calm evening routine, time near water or in nature, and care for one's mother or elders; Monday is associated with the Moon.",
  Mars: "Traditionally: regular physical exercise, disciplined routines and service; Tuesday is associated with Mars.",
  Mercury: "Traditionally: study, clear and truthful speech, and charity towards students; Wednesday is associated with Mercury.",
  Jupiter: "Traditionally: respect for teachers, study of scripture or philosophy, and charity; Thursday is associated with Jupiter.",
  Venus: "Traditionally: keeping surroundings clean and harmonious, honouring partners and the arts; Friday is associated with Venus.",
  Saturn: "Traditionally: patience, regular work, service to those in need and simple living; Saturday is associated with Saturn.",
  Rahu: "Traditionally: grounding routines, avoiding shortcuts and excess, and service; many people recite a Rahu mantra on Saturdays.",
  Ketu: "Traditionally: meditation, quiet reflection and simplifying possessions; many people recite a Ketu mantra on Tuesdays or Thursdays.",
};

export const DASHA_DISCLAIMER =
  "These readings are traditional Vedic interpretations offered for reflection. They are not predictions or guarantees of any event, and not medical, legal or financial advice.";

export interface PeriodReading {
  level: "Mahadasha" | "Antardasha" | "Pratyantardasha";
  lord: Planet;
  start: string;
  end: string;
  summary: string;
  chartLinks: string[];
}

export interface AreaReading { id: string; title: string; text: string }

export interface DashaInterpretation {
  source: "rules";
  disclaimer: string;
  birth: { title: string; text: string };
  balance: { title: string; text: string };
  periods: PeriodReading[];
  upcoming: { title: string; items: string[] };
  areas: AreaReading[];
  opportunities: string[];
  challenges: string[];
  remedies: { lord: Planet; text: string }[];
  advanced: { title: string; items: { label: string; value: string }[] };
  chartNote: string | null;
}

const ord = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : Math.min(n % 10, 4) % 4] ?? "th"}`;
const years = (y: number) => `${y.toFixed(2)} years`;
const dateText = (iso: string) => iso.slice(0, 10);

interface Facts {
  house?: number;
  sign?: string;
  owned: number[];
  dignity?: string;
  navamsaSign?: string;
}

const factsFor = (k: KundaliResult, p: Planet): Facts => {
  const placed = k.planets?.find((x) => x.planet === p);
  const owned = (k.houses?.d1 ?? []).filter((h) => h.lord === p).map((h) => h.house);
  if (!placed) return { owned };
  let dignity: string | undefined;
  try { dignity = dignityOf(p, placed.rashi.sign, placed.degreeInSign); } catch { dignity = undefined; }
  const nav = k.navamsa?.planets.find((x) => x.planet === p);
  return { house: placed.house, sign: placed.rashi.name, owned, dignity, navamsaSign: nav?.rashi.name };
};

const linkText = (p: Planet, f: Facts): string[] => {
  const out: string[] = [];
  if (f.house) out.push(`${p} sits in the ${ord(f.house)} house (${HOUSE_THEMES[f.house]}) in ${f.sign}${f.dignity && f.dignity !== "neutral" ? `, ${f.dignity}` : ""}.`);
  if (f.owned.length) out.push(`${p} rules the ${f.owned.map(ord).join(" and ")} house${f.owned.length > 1 ? "s" : ""} (${f.owned.map((h) => HOUSE_THEMES[h]).join("; ")}).`);
  return out;
};

const periodSummary = (level: PeriodReading["level"], p: Planet, f: Facts): string => {
  const t = PLANET_THEMES[p];
  const where = f.house
    ? ` In your chart it is linked to ${[...new Set([f.house, ...f.owned])].sort((a, b) => a - b).map((h) => HOUSE_THEMES[h]).join("; ")}, so those areas tend to come into focus.`
    : " Your chart's houses were not available for this reading, so only the planet's general meaning is described.";
  return `${level === "Mahadasha" ? "This long period" : level === "Antardasha" ? "This sub-period" : "This short phase"} is ruled by ${p}, which traditionally stands for ${t.nature}. People often find it favours ${t.likes}.${where} Traditionally it also asks for care around ${t.watch}.`;
};

export const buildInterpretation = (kundali: KundaliResult, timeline: DashaTimeline, current: CurrentDasha): DashaInterpretation => {
  const nak = timeline.nakshatra;
  const first = timeline.mahadashas[0];
  const haveChart = Boolean(kundali.planets && kundali.houses);

  const periods: PeriodReading[] = [];
  const sources: [PeriodReading["level"], Planet | undefined, string | undefined, string | undefined][] = [
    ["Mahadasha", current.mahadasha?.lord, current.mahadasha?.start, current.mahadasha?.end],
    ["Antardasha", current.antardasha?.lord, current.antardasha?.start, current.antardasha?.end],
    ["Pratyantardasha", current.pratyantardasha?.lord, current.pratyantardasha?.start, current.pratyantardasha?.end],
  ];
  for (const [level, lord, start, end] of sources) {
    if (!lord || !start || !end) continue;
    const f = factsFor(kundali, lord);
    periods.push({ level, lord, start: dateText(start), end: dateText(end), summary: periodSummary(level, lord, f), chartLinks: linkText(lord, f) });
  }

  const lords = [...new Set(periods.map((p) => p.lord))];
  const areas: AreaReading[] = AREAS.map((a) => {
    const lines: string[] = [];
    for (const p of periods) {
      const f = factsFor(kundali, p.lord);
      const hit = [...new Set([...(f.house ? [f.house] : []), ...f.owned])].filter((h) => a.houses.includes(h));
      if (hit.length) {
        lines.push(`The ${p.level} lord ${p.lord} is connected to the ${hit.map(ord).join(" and ")} house (${hit.map((h) => HOUSE_THEMES[h]).join("; ")}), so ${a.focus} are traditionally emphasised during this ${p.level}.`);
      }
    }
    const mainLord = periods[0]?.lord;
    const general = mainLord ? `${mainLord}'s general nature (${PLANET_THEMES[mainLord].nature}) shapes the tone of this area during the current Mahadasha.` : "";
    return {
      id: a.id,
      title: a.title,
      text: lines.length
        ? `${lines.join(" ")} ${general}`.trim()
        : haveChart
          ? `None of the current period lords directly rules or occupies the houses usually linked with ${a.focus} in your chart, so no special emphasis is read here. ${general}`.trim()
          : `Your chart's houses are not available, so only the general nature of the current planets applies. ${general}`.trim(),
    };
  });

  const upcoming = {
    title: "Upcoming transitions",
    items: current.upcoming.map((u) =>
      u.level === "mahadasha"
        ? `${u.lord} Mahadasha begins on ${u.startLocal}.`
        : `${u.parent} - ${u.lord} Antardasha begins on ${u.startLocal}.`,
    ),
  };

  const opportunities = lords.map((l) => `${l} periods: ${PLANET_THEMES[l].likes}.`);
  const challenges = lords.map((l) => `${l} periods ask for care around ${PLANET_THEMES[l].watch}.`);

  const adv: { label: string; value: string }[] = [
    { label: "Birth Nakshatra", value: `${nak.name}, pada ${nak.pada} (lord ${nak.lord})` },
    { label: "Moon's sidereal longitude", value: `${nak.moonLongitude.toFixed(4)} degrees (Lahiri ayanamsa)` },
    { label: "Progress through the Nakshatra", value: `${(nak.elapsedFraction * 100).toFixed(2)}% elapsed, ${(nak.remainingFraction * 100).toFixed(2)}% remaining` },
    { label: "Balance of the first Mahadasha", value: `${nak.lord}: ${years(timeline.balanceAtBirth.years)} = remaining fraction x ${nak.lord}'s full period` },
    { label: "Antardasha length", value: "Mahadasha length x (Antardasha lord's years / 120)" },
    { label: "Pratyantardasha length", value: "Antardasha length x (Pratyantardasha lord's years / 120)" },
    { label: "Year convention", value: timeline.yearConvention },
    { label: "Time zone for dates", value: timeline.timeZone },
  ];
  for (const p of periods) {
    const f = factsFor(kundali, p.lord);
    adv.push({ label: `${p.level} lord ${p.lord}`, value: [f.sign ? `${f.sign}${f.dignity ? ` (${f.dignity})` : ""}` : "", f.house ? `house ${f.house}` : "", f.owned.length ? `rules house${f.owned.length > 1 ? "s" : ""} ${f.owned.join(", ")}` : "", f.navamsaSign ? `Navamsa: ${f.navamsaSign}` : ""].filter(Boolean).join("; ") || "chart placement not available" });
  }

  return {
    source: "rules",
    disclaimer: DASHA_DISCLAIMER,
    birth: {
      title: "Your birth Nakshatra and starting Mahadasha",
      text: `At birth the Moon was in ${nak.name} (pada ${nak.pada}), whose lord is ${nak.lord}. Vimshottari Dasha therefore begins with the ${nak.lord} Mahadasha. ${nak.lord} traditionally stands for ${PLANET_THEMES[nak.lord].nature}.`,
    },
    balance: {
      title: "Balance of the first Mahadasha at birth",
      text: `The Moon had completed ${(nak.elapsedFraction * 100).toFixed(1)}% of ${nak.name}, so ${timeline.balanceAtBirth.ymd.years} years, ${timeline.balanceAtBirth.ymd.months} months and ${timeline.balanceAtBirth.ymd.days} days of the ${nak.lord} Mahadasha remained at birth. It ran from ${first.startLocal} to ${first.endLocal}.`,
    },
    periods,
    upcoming,
    areas,
    opportunities,
    challenges,
    remedies: lords.map((l) => ({ lord: l, text: REMEDIES[l] })),
    advanced: { title: "Advanced Astrology Details", items: adv },
    chartNote: haveChart ? null : "Exact birth time was not available, so house-based readings are omitted.",
  };
};
