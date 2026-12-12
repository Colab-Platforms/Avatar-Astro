import type { GuruChart, GuruFact } from "../gemstone/chart.guru.js";

export interface ChartRule { factKey: string; meaning: string }

/** Planet placements are only handed over when the message is about the chart, so ordinary replies are not filled with jargon. */
const ABOUT_CHART = /\b(chart|kundli|kundali|horoscope|planets?|graha|house|bhava|sun|moon|mars|mangal|mercury|budh|jupiter|brihaspati|venus|shukra|saturn|shani|rahu|ketu|dasha|antardasha|mahadasha)\b|कुंडली|कुण्डली|ग्रह/i;

export function chartFactsFor(chart: GuruChart | null, question: string): GuruFact[] {
  if (!chart?.available) return [];
  return ABOUT_CHART.test(question) ? [...chart.core, ...chart.placements] : chart.core;
}

export function chartPrompt(chart: GuruChart | null, facts: GuruFact[], rules: ChartRule[]): string {
  if (!chart?.available || !facts.length) return "";
  // Each meaning is tied to the fact it was written for; one that matches no given fact is dropped.
  const meanings = rules.flatMap((r) => {
    const fact = facts.find((f) => f.factKey === r.factKey);
    return fact ? [`- ${fact.text}: ${r.meaning}`] : [];
  });
  return [
    `The user switched on "use my birth chart". These facts were calculated from their saved birth details. You may rely on them; never change them or add any other placement, sign, nakshatra, dasha, yoga or dosha. The birth nakshatra listed here is a verified chart fact.\n${facts.map((f) => `- ${f.text}`).join("\n")}`,
    chart.notes?.length ? `What is missing and why (explain this simply if they ask about it):\n${chart.notes.map((n) => `- ${n}`).join("\n")}` : "",
    "Their birth details are already saved. Never ask for birth date, time or place in this chat and never say you will look something up. If something is missing because there is no birth time, they can add it in Dashboard, Profile & Settings.",
    meanings.length
      ? `Reviewed traditional meanings you may use, only for the fact each belongs to:\n${meanings.join("\n")}\nSay them as "traditionally linked with", never as certain. For a fact without a meaning here, state it only; if asked, say a checked meaning has not been added yet and do not hint at one.\nIf they ask what the chart says about the future, share these traditional tendencies as they relate to the question, and you may name the dasha periods listed above with their months, for example "your Ketu antardasha starts in Mar 2028, a period traditionally linked with ...". Use only the periods and meanings given here. Describe a period as "supportive for" or "a time linked with" a theme, never as a promise. No salary figures, company names, exact event dates or remedies. Answer such a chart question directly, without asking a question first.`
      : "No reviewed meaning is available for these facts. You may state the facts and the dasha periods with their months, but do not say what any placement or dasha means, causes or brings. This includes general astrology knowledge: never say what a planet, sign, ascendant, Moon sign or dasha is 'about', 'supports', 'gives' or 'makes you'. If they ask what one means, say plainly that you do not have a reviewed meaning for it yet. Do not hint at one either, for example by asking about money, marriage, work or health because of a house or planet.",
    "Mention the chart only when they ask about it or it truly helps; someone who is upset needs to be heard first. Never promise an event or give an exact event date (dasha periods with their months are fine), and never use it to cause fear.",
  ].filter(Boolean).join("\n\n");
}

const PLANET_LIST = "sun|moon|mars|mercury|jupiter|venus|saturn|rahu|ketu|surya|chandra|mangal|budh|guru|brihaspati|shukra|shani";
const PLANET_ALIAS: Record<string, string> = {
  sun: "sun", surya: "sun",
  moon: "moon", chandra: "moon",
  mars: "mars", mangal: "mars",
  mercury: "mercury", budh: "mercury",
  jupiter: "jupiter", guru: "jupiter", brihaspati: "jupiter",
  venus: "venus", shukra: "venus",
  saturn: "saturn", shani: "saturn",
  rahu: "rahu", ketu: "ketu",
};
const SIGN_RE = "aries|taurus|gemini|cancer|leo|virgo|libra|scorpio|sagittarius|capricorn|aquarius|pisces|mesha|vrishabha|mithuna|karka|simha|kanya|tula|vrischika|dhanu|makara|kumbha|meena";
const INVENTED_DOSHA = /\b(mangal dosha|manglik|kaal sarp|kalsarpa|pitra dosha|pitru dosha|nadi dosha|sade sati|shani dosha|kemdrum)\b/i;

/**
 * Catches explicit chart placements, dasha planets or doshas that were not supplied in the calculated chart
 * (or claimed when the chart switch is off). General metaphors like "under the moon" are ignored.
 */
export function findUnverifiedChartClaims(replyText: string, chart: GuruChart | null, useChart: boolean): string[] {
  const bad: string[] = [];
  if (INVENTED_DOSHA.test(replyText)) {
    const m = INVENTED_DOSHA.exec(replyText);
    if (m) bad.push(m[1]);
  }
  const hasChart = useChart && !!chart?.available;
  const factsText = hasChart ? [...chart.core, ...chart.placements].map((f) => f.text.toLowerCase()).join("\n") : "";
  const allowedDashas = new Set(
    hasChart
      ? chart.core
          .filter((f) => f.factKey?.startsWith("dasha:") || f.factKey?.startsWith("antardasha:"))
          .map((f) => f.factKey!.split(":")[1])
      : [],
  );

  // Explicit dasha claims: "Saturn mahadasha", "in Rahu antardasha", "your Ketu dasha".
  for (const m of replyText.matchAll(new RegExp(`\\b(${PLANET_LIST})\\s+(mahadasha|antardasha|dasha)\\b`, "gi"))) {
    const planet = PLANET_ALIAS[m[1].toLowerCase()];
    if (!hasChart || !allowedDashas.has(planet)) bad.push(`${m[1]} ${m[2]}`);
  }
  for (const m of replyText.matchAll(new RegExp(`\\bin\\s+(?:your\\s+)?(${PLANET_LIST})\\s+(?:period|mahadasha|antardasha|dasha)\\b`, "gi"))) {
    const planet = PLANET_ALIAS[m[1].toLowerCase()];
    if (!hasChart || !allowedDashas.has(planet)) bad.push(`${m[1]} period`);
  }

  // Explicit "your <planet> is in <sign|house N>" or "<planet> in house N".
  for (const m of replyText.matchAll(new RegExp(`\\b(${PLANET_LIST})\\s+(?:is\\s+)?in\\s+(?:the\\s+)?(?:(\\d{1,2})(?:st|nd|rd|th)?\\s+house|house\\s+(\\d{1,2})|(${SIGN_RE}))\\b`, "gi"))) {
    const planet = PLANET_ALIAS[m[1].toLowerCase()];
    const house = m[2] || m[3];
    const sign = m[4]?.toLowerCase();
    if (!hasChart) {
      bad.push(m[0]);
    } else if (house) {
      const ok = chart.placements.some((p) => p.factKey === `planet:${planet}:house:${house}`);
      if (!ok) bad.push(m[0]);
    } else if (sign) {
      const line = factsText.split("\n").find((l) => l.startsWith(`${planet}:`) || l.startsWith(`${planet} sign`));
      if (!line || !line.includes(sign)) bad.push(m[0]);
    }
  }

  // Explicit "your ascendant / lagna / moon sign / sun sign is <Sign>".
  for (const m of replyText.matchAll(new RegExp(`\\byour\\s+(?:moon sign|chandra rashi|sun sign|surya rashi|ascendant|rising sign|lagna)\\s+is\\s+(${SIGN_RE})\\b`, "gi"))) {
    const sign = m[1].toLowerCase();
    if (!hasChart || !factsText.includes(sign)) bad.push(m[0]);
  }

  return [...new Set(bad)];
}
