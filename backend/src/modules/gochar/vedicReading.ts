/**
 * Verified generation: facts -> prompt -> AI -> parse -> validate against the facts -> retry once with the violations -> or fail.
 * Nothing is stored or returned unless it passed validation. The model call is injected, so this is testable without a network.
 */
import { plainAstrologyRule } from "../../utils/plainAstrology.js";
import { validateAgainstFacts } from "./validate.js";
import type { PeriodKind, VedicFacts } from "./facts.js";

export class UnverifiedReadingError extends Error {
  constructor(message: string, readonly violations: string[] = []) { super(message); }
}

export interface ChatMessage { role: "system" | "user"; content: string }
export type CallModel = (messages: ChatMessage[]) => Promise<string>;

const PERIOD_WORD: Record<PeriodKind, string> = { daily: "day", weekly: "week", monthly: "month" };
const SENTENCES: Record<PeriodKind, string> = { daily: "1-2 short sentences", weekly: "2-3 short sentences", monthly: "2-3 short sentences" };

export const KEYS: Record<PeriodKind, string> = {
  daily: `{"overview":"the day's overall theme","career":"work, business, money - with one practical tip","love":"relationships theme","health":"general wellness tip, no medical claims","mood":"likely emotional theme","opportunities":"what you can make use of","mindful":"what to watch out for","guidance":"ONE practical thing to do today"}`,
  weekly: `{"overview":"the week's overall theme","career":"work and professional life","love":"love and relationships","finance":"money and spending, general mindset only","health":"general wellness guidance, no medical claims","family":"home and family life","advice":"ONE practical thing to do this week"}`,
  monthly: `{"overview":"the month's overall theme","career":"work and professional life","love":"love and relationships","finance":"money and spending, general mindset only","health":"general wellness guidance, no medical claims","family":"home and family life","advice":"ONE practical thing to do this month"}`,
};

/** The facts block given to the model: the same data the validator checks against. */
const factsBlock = (f: VedicFacts): string => JSON.stringify({
  rashi: f.rashi, period: f.period, referenceTime: f.reference.istLabel, conventions: f.conventions, panchang: f.panchang,
  grahas: f.planets.map((p) => ({ graha: p.planet, rashi: p.rashi, degree: p.degreeInSign, houseFromRashi: p.house, classicallyFavourable: p.favourable, retrograde: p.retrograde, combust: p.combust, nakshatra: f.allowedNakshatras.includes(p.nakshatra) ? p.nakshatra : undefined })),
  saturn: f.saturn, events: f.events.map((e) => ({ when: e.when, date: e.dateLabel, what: e.text })),
}, null, 1);

export const buildMessages = (f: VedicFacts, feedback: string[] = []): ChatMessage[] => {
  const word = PERIOD_WORD[f.kind];
  const user = `Write the ${f.kind} horoscope for the Vedic Rashi ${f.rashi.name} for the ${word} ${f.period.start === f.period.end ? f.period.start : `${f.period.start} to ${f.period.end}`}.

This is a general reading for everyone whose Janma Rashi (Moon sign) is ${f.rashi.name}. It is NOT a personal birth-chart prediction. It is based only on the verified Vedic (sidereal) Gochar facts below, which were calculated by software. Houses are counted from ${f.rashi.name}.

VERIFIED FACTS (JSON):
${factsBlock(f)}

INTERPRETATION NOTES (approved wording you may paraphrase):
${f.notes.map((n) => `- ${n}`).join("\n")}

Rules:
- Use ONLY the facts and notes above. Do not add, change or invent any planetary position, house, transit, retrograde, Nakshatra, Dasha, Yoga, Dosha or date. If something is not listed, do not mention it.
- Name Rashis by their Sanskrit names exactly as given (e.g. Mesha). Never use Western sign names, "Sun sign", "tropical" or Western astrology ideas.
- Do not mention Dashas, Yogas, the Lagna or the reader's own birth chart: this reading does not use them.
- Only mention a retrograde, Sade Sati or Dhaiya if the facts say so. Only use a date exactly as written in the events ("29 March"). No clock times, no years.
- Express each point as traditional Gochar guidance for reflection, not a fixed prediction. No guaranteed outcomes, no medical, legal or financial-product advice, no fear-based language.
- Plain, warm, everyday English. ${SENTENCES[f.kind]} per field. Do not repeat the same point in different fields. Where you use a Sanskrit term, explain it in a few words.
- Do NOT include lucky colours or numbers.
${feedback.length ? `\nYour previous answer was rejected because it ${feedback.join("; ")}. Fix every one of these.\n` : ""}
Return ONLY valid JSON (no markdown, no fences) with exactly these keys:
${KEYS[f.kind]}`;
  return [
    { role: "system", content: `You write short, safe, plain-English horoscopes as reflective guidance, using only supplied Vedic astrology facts.${plainAstrologyRule()}` },
    { role: "user", content: user },
  ];
};

const stringsOf = (o: unknown): string[] => (o && typeof o === "object" ? Object.values(o as Record<string, unknown>).flatMap((v) => (typeof v === "string" ? [v] : [])) : []);

/** Runs the model up to `attempts` times; returns the first reading that parses and passes validation. */
export async function composeVerifiedReading<T>(opts: {
  facts: VedicFacts;
  callModel: CallModel;
  /** Turns the model's JSON into the typed sections, or null when incomplete. Lucky details are removed before this. */
  parse: (raw: unknown) => T | null;
  attempts?: number;
  /**
   * Further checks that run ONLY after the facts validator has passed (so it always runs first). Each returned string is a violation;
   * both validators must be clean for a reading to be accepted, and the violations of either are fed back to the model on a retry.
   */
  extraChecks?: (sections: T, facts: VedicFacts) => string[];
}): Promise<{ sections: T; attempts: number }> {
  const max = opts.attempts ?? 2;
  let feedback: string[] = [];
  let lastIssue = "returned no usable reading";
  for (let i = 1; i <= max; i++) {
    const content = await opts.callModel(buildMessages(opts.facts, feedback));
    const match = typeof content === "string" ? content.match(/\{[\s\S]*\}/) : null;
    let raw: any = null;
    try { raw = match ? JSON.parse(match[0]) : null; } catch { raw = null; }
    if (raw && typeof raw === "object") delete raw.lucky; // lucky details were never calculated, so they are never shown
    const sections = raw ? opts.parse(raw) : null;
    if (!sections) { feedback = ["was not the complete JSON object asked for"]; lastIssue = feedback[0]; continue; }
    const violations = validateAgainstFacts(stringsOf(sections), opts.facts);
    if (!violations.length && opts.extraChecks) violations.push(...opts.extraChecks(sections, opts.facts));
    if (!violations.length) return { sections, attempts: i };
    feedback = violations.slice(0, 5);
    lastIssue = `made claims the facts do not support (${feedback.join("; ")})`;
  }
  throw new UnverifiedReadingError(`The horoscope ${lastIssue}`, feedback);
}
