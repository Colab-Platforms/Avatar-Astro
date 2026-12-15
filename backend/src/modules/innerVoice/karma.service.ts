import { calendarFacts, type TodayCalendar } from "../guru/guru.calendar.js";
import { isInLanguage } from "../guru/guru.language.js";
import { findUnverifiedReferences } from "../guru/guru.scripture.js";
import { citesScripture, namesCalendarTerm } from "../gemstone/panchang.birth.js";
import { languageDirective, languageInfo, namesCalendarTermIn, tokenBudget, type ResponseLanguage } from "../../utils/responseLanguage.js";

export const MIN_KARMA_CHARS = 3;
export const MAX_KARMA_CHARS = 1500;

export interface KarmaAnswer {
  thought: string;
  action: string;
  remember: string;
}

export interface KarmaTurnInput {
  question: string;
  answer: { thought: string; action: string };
}

export interface KarmaRequest {
  question: string;
  previous: KarmaTurnInput[];
  language: ResponseLanguage;
}

export interface KarmaDeps {
  calendar: () => Promise<TodayCalendar | null>;
  complete: (messages: { role: "system" | "user" | "assistant"; content: string }[], maxTokens: number) => Promise<string>;
  reject: (reason: string) => void;
}

export type KarmaOutcome =
  | { ok: true; answer: KarmaAnswer }
  | { ok: false; code: "UNAVAILABLE" | "CHECK_FAILED" | "WRONG_LANGUAGE" };

const PAKSHA_IDEA: Record<"Shukla" | "Krishna", string> = {
  Shukla: "bright half (the Moon grows bigger each night): starting, building, growing",
  Krishna: "dark half (the Moon grows smaller each night): reflecting, finishing, letting go",
};

const ROMAN_DAYS = ["ravivar", "somvar", "mangalvar", "budhvar", "guruvar", "shukravar", "shanivar"];
const CITES_SCRIPTURE_EXTRA = /\b(chapter|verse|shloka|sloka|adhyay|adhyaya|canto|skandha|gita|bhagavad|bhagwad|bhagavata|purana)\b|अध्याय|श्लोक|गीता|भगवद्|पुराण/i;

const str = (v: unknown, max: number): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

export function parseKarmaRequest(body: unknown, lang: ResponseLanguage): KarmaRequest | string {
  const b = (body ?? {}) as Record<string, unknown>;
  const question = typeof b.question === "string" ? b.question.trim().slice(0, MAX_KARMA_CHARS) : "";
  if (question.length < MIN_KARMA_CHARS) return "question is required";
  const previous = (Array.isArray(b.previous) ? b.previous : [])
    .slice(-2)
    .filter((t: any) => typeof t?.question === "string" && t.question.trim() && t?.answer && typeof t.answer.thought === "string" && typeof t.answer.action === "string")
    .map((t: any) => ({
      question: t.question.trim().slice(0, MAX_KARMA_CHARS),
      answer: {
        thought: str(t.answer.thought, 300),
        action: str(t.answer.action, 200),
      },
    }));
  return { question, previous, language: lang };
}

export function buildKarmaPrompt(calendar: TodayCalendar | null, lang: ResponseLanguage): string {
  const calendarBlock = calendar
    ? `Background (verified, for you only; do NOT name any of it in your reply). Today's Hindu calendar for ${calendar.place}:\n${calendarFacts(calendar).map((f) => `- ${f.label}: ${f.value}`).join("\n")}\nIf it helps, you may use ONLY this idea about the Moon: ${PAKSHA_IDEA[calendar.paksha]}.`
    : `Today's Hindu calendar is not available right now. Do not mention any tithi, nakshatra, yoga, karana, month or festival. Say nothing about today's calendar.`;
  const replyRule = lang === "en"
    ? "Write in very simple English that a 10-year-old can follow."
    : "Write the whole reply in the chosen language, in its own script, in very simple words that a 10-year-old can follow.";

  return `You are a calm, kind guide for the Know Your Karma feature. Karma here simply means our actions and choices. You give one short reflection. It is a thought to reflect on, never a fact or a prediction.

${calendarBlock}

Rules:
- Answer the person's question directly and logically. Connect it to their own actions and choices.
- Use very simple words and short sentences, so a child can understand. No hard Sanskrit words unless you explain them in a few simple words.
- ${replyRule}
- ${languageDirective(lang)}
- Never name any tithi, nakshatra, yoga, karana, month, festival or weekday, and never say what any of them means. If asked about a date or festival, say you do not have it.
- Do not quote any scripture, chapter or verse. Do not invent facts.
- Never predict what will happen. No fear, guilt or "karmic debt".
- For health, money or relationship distress, gently suggest talking to someone they trust or a qualified person.
- Do not repeat the same idea in different parts.

Return ONLY a JSON object with exactly these keys:
{
  "thought": "1 or 2 short sentences: a karma thought that answers this person's question",
  "action": "ONE small, practical good action they can do today, in one short sentence",
  "remember": "ONE short, encouraging sentence"
}`;
}

function extractJson(raw: string): unknown {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
}

function namesAnyCalendarTerm(text: string, lang: ResponseLanguage): boolean {
  if (namesCalendarTerm(text)) return true;
  const lower = text.toLowerCase();
  if (ROMAN_DAYS.some((d) => new RegExp(`\\b${d}\\b`).test(lower))) return true;
  if (lang !== "en" && namesCalendarTermIn(text, lang)) return true;
  // Also catch Devanagari calendar terms even if user picked English/another language.
  if (lang !== "hi" && namesCalendarTermIn(text, "hi")) return true;
  return false;
}

export function checkKarmaAnswer(raw: string, lang: ResponseLanguage): { answer: KarmaAnswer; reason?: undefined } | { answer: null; reason: "bad" | "wrongLanguage" } {
  const obj = extractJson(raw) as Record<string, unknown> | null;
  if (!obj || typeof obj !== "object") return { answer: null, reason: "bad" };
  const answer: KarmaAnswer = {
    thought: str(obj.thought, 300),
    action: str(obj.action, 200),
    remember: str(obj.remember, 130),
  };
  if (!answer.thought || !answer.action) return { answer: null, reason: "bad" };
  const written = [answer.thought, answer.action, answer.remember].join(" ");
  if (namesAnyCalendarTerm(written, lang) || citesScripture(written) || CITES_SCRIPTURE_EXTRA.test(written) || findUnverifiedReferences(written, []).length > 0) {
    return { answer: null, reason: "bad" };
  }
  if (!isInLanguage(written, lang)) return { answer: null, reason: "wrongLanguage" };
  return { answer };
}

export async function answerKarma(req: KarmaRequest, deps: KarmaDeps): Promise<KarmaOutcome> {
  const calendar = await deps.calendar().catch(() => null);
  const system = buildKarmaPrompt(calendar, req.language);
  const history = req.previous.flatMap((t) => [
    { role: "user" as const, content: t.question },
    { role: "assistant" as const, content: [t.answer.thought, t.answer.action].filter(Boolean).join(" ") },
  ]);
  const maxTokens = tokenBudget(900, req.language, 8000);
  let failure: "bad" | "wrongLanguage" = "bad";

  for (let attempt = 0; attempt < 2; attempt++) {
    const info = languageInfo(req.language);
    const note = attempt > 0 && failure === "wrongLanguage"
      ? [{ role: "system" as const, content: `Your previous reply was not written in ${info.english}. Write the whole reply again, entirely in ${info.english} (${info.native}), in its own script.` }]
      : [];
    let raw: string;
    try {
      raw = await deps.complete(
        [{ role: "system", content: system }, ...note, ...history, { role: "user", content: req.question }],
        maxTokens,
      );
    } catch {
      return { ok: false, code: "UNAVAILABLE" };
    }
    const checked = checkKarmaAnswer(raw, req.language);
    if (checked.answer) return { ok: true, answer: checked.answer };
    failure = checked.reason;
  }

  deps.reject(failure === "wrongLanguage" ? "wrong-language" : "failed-checks");
  return { ok: false, code: failure === "wrongLanguage" ? "WRONG_LANGUAGE" : "CHECK_FAILED" };
}

