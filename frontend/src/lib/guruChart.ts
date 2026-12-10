import { API_BASE_URL } from "@/lib/api";
import { authedFetch } from "@/lib/authedFetch";

export interface GuruFact { factKey: string | null; text: string }
export interface ChartRule { factKey: string; meaning: string }
export type GuruChart =
  | { available: false; reason: string }
  | { available: true; timeKnown: boolean; core: GuruFact[]; placements: GuruFact[]; notes?: string[] };

/** The signed-in user's chart facts, calculated by the server from their saved birth details. Null if it cannot be read. */
export async function fetchGuruChart(): Promise<GuruChart | null> {
  try {
    const res = await authedFetch(`${API_BASE_URL}/inner-voice/my-chart`);
    const data = await res.json();
    return res.ok && data?.success ? (data.data as GuruChart) : null;
  } catch {
    return null;
  }
}

/** Planet placements are only handed over when the message is about the chart, so ordinary replies are not filled with jargon. */
const ABOUT_CHART = /\b(chart|kundli|kundali|horoscope|planets?|graha|house|bhava|sun|moon|mars|mangal|mercury|budh|jupiter|brihaspati|venus|shukra|saturn|shani|rahu|ketu)\b|कुंडली|कुण्डली|ग्रह/i;

export function chartFactsFor(chart: GuruChart | null, question: string): GuruFact[] {
  if (!chart?.available) return [];
  return ABOUT_CHART.test(question) ? [...chart.core, ...chart.placements] : chart.core;
}

/** Reviewed, published astrology rules for exactly these facts. Empty when there are none or the search fails. */
export async function fetchChartRules(question: string, facts: GuruFact[]): Promise<ChartRule[]> {
  const factKeys = facts.map((f) => f.factKey).filter(Boolean);
  if (!factKeys.length) return [];
  try {
    const res = await authedFetch(`${API_BASE_URL}/knowledge/search`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout?.(3000),
      body: JSON.stringify({ query: question, types: ["ASTRO_RULE"], factKeys, limit: 5 }),
    });
    const data = await res.json();
    return res.ok && data?.success && Array.isArray(data.data) ? data.data.map((h: ChartRule) => ({ factKey: h.factKey, meaning: h.meaning })) : [];
  } catch {
    return [];
  }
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
      : "No reviewed meaning is available for these facts. You may state the facts and the dasha periods with their months, but do not say what any placement or dasha means, causes or brings. If they ask what one means, say plainly that you do not have a reviewed meaning for it yet. Do not hint at one either, for example by asking about money, marriage, work or health because of a house or planet.",
    "Mention the chart only when they ask about it or it truly helps; someone who is upset needs to be heard first. Never predict events or dates from it, and never use it to cause fear.",
  ].filter(Boolean).join("\n\n");
}
