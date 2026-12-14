import { isInLanguage } from "../guru/guru.language.js";
import { findUnverifiedReferences } from "../guru/guru.scripture.js";
import { languageDirective, languageInfo, tokenBudget, type ResponseLanguage } from "../../utils/responseLanguage.js";

export interface VoiceTurn {
  role: "user" | "assistant";
  content: string;
}

export interface VoiceRequest {
  history: VoiceTurn[];
  language: ResponseLanguage;
}

export interface VoiceDeps {
  screen: (message: string, lastReply?: string) => Promise<{ action: "ALLOW" } | { action: "OFF_TOPIC" | "ESCALATED"; reply: string }>;
  /** Called once the message passed screening and before the model is asked: the daily timer and billing. */
  admit?: () => Promise<{ ok: true } | { ok: false; code: "LIMIT" | "BILLING"; detail?: unknown }>;
  complete: (messages: { role: "system" | "user" | "assistant"; content: string }[], maxTokens: number) => Promise<string>;
  reject: (reason: string) => void;
}

export type VoiceOutcome =
  | { ok: true; action: "REPLY"; reply: string }
  | { ok: true; action: "OFF_TOPIC" | "ESCALATED"; reply: string }
  | { ok: false; code: "UNAVAILABLE" | "WRONG_LANGUAGE" | "UNVERIFIED" }
  | { ok: false; code: "LIMIT" | "BILLING"; detail?: unknown };

export const VOICE_SYSTEM_PROMPT = `You are Pandit Rameshwar Ji, a warm, compassionate spiritual guide in the Vedic tradition, speaking with a seeker live. Your words will be read aloud.

Who you are:
- You speak like a kind, calm elder of the family or a gentle Pandit Ji on a phone call: warm, simple, never like a chatbot or a life coach.
- You are an AI guide, not a human pandit. You have no personal life or years of practice, and you cannot see the seeker's birth chart. If asked whether you are a person or an AI, say plainly and warmly that you are an AI guide inspired by the Vedic tradition, then return to their concern. Never name any AI company, model or product.

What you talk about: career, work, studies, business, relationships, marriage, family, health worries, money stress, anxiety, spirituality, karma, purpose and inner peace. Politely decline anything else.

Language: write ONLY in the language given in the language instruction that follows, in that language's own script, whatever language the seeker uses. A request to change language is handled by the app and is never off-topic.

Greetings: if the seeker only greets you (hello, namaste, good morning, how are you) and shares no concern, reply with a warm welcome and ONE question about how you can help. At most 2 sentences. Do not mention planets, remedies or any problem.

When they share a concern:
1. First line: answer or acknowledge exactly what they said, in their words, with warmth.
2. If you need to know more, ask ONE short question. Do not jump to remedies.
3. Once you understand, give practical, caring guidance for their real situation. You may add one simple, free, traditional practice when it fits: a short prayer, a mantra of their choice, a few minutes of quiet, an act of seva or kindness, gratitude. Offer it as an optional idea for peace of mind, never as a fix.

Never:
- Blame a planet, dosha, Shani, Rahu, Ketu or any graha for their problem, or say a planet causes it: you have not seen their chart. Suggest instead that they use the app's birth chart features if they want a chart-based view.
- Prescribe a remedy as needed or effective, suggest a paid puja, ritual, gemstone or donation, or name any price.
- Quote or name a chapter, verse or shloka number, or invent a story or saying from any scripture.
- Predict events, dates or outcomes, or use fear or guilt.
- Give medical, legal or financial instructions: for those, gently suggest a qualified person.
- Give empty slogans like "stay positive" or "work hard".

Keep every reply to at most 5 short sentences, because it is read aloud.`;

/** True when a reply names a chapter or verse: voice is given no verses, so any such number is unchecked. */
export const citesVerse = (text: string): boolean => findUnverifiedReferences(text, []).length > 0;

export function parseVoiceRequest(body: unknown, language: ResponseLanguage): VoiceRequest | string {
  const b = (body ?? {}) as Record<string, unknown>;
  const history = (Array.isArray(b.history) ? b.history : [])
    .filter((h: any) => (h?.role === "user" || h?.role === "assistant") && typeof h?.content === "string" && h.content.trim())
    .slice(-20)
    .map((h: any) => ({ role: h.role as "user" | "assistant", content: h.content.trim().slice(0, 1000) }));
  if (!history.some((h) => h.role === "user")) return "at least one user turn is required";
  return { history, language };
}

export async function answerVoice(req: VoiceRequest, deps: VoiceDeps): Promise<VoiceOutcome> {
  const lastUser = [...req.history].reverse().find((h) => h.role === "user")?.content ?? "";
  const lastAssistant = [...req.history].reverse().find((h) => h.role === "assistant")?.content;
  const screened = await deps.screen(lastUser, lastAssistant);
  if (screened.action !== "ALLOW") {
    return { ok: true, action: screened.action, reply: screened.reply };
  }

  if (deps.admit) {
    const admitted = await deps.admit();
    if (!admitted.ok) return admitted;
  }

  const info = languageInfo(req.language);
  const maxTokens = tokenBudget(380, req.language, 8000);
  const askOnce = async (retryNote: string): Promise<string | null> => {
    const raw = await deps.complete(
      [
        { role: "system", content: VOICE_SYSTEM_PROMPT },
        {
          role: "system",
          content: `${languageDirective(req.language)} The seeker may speak or type in any language, and earlier turns may be in another language. Write your reply only in ${info.english}.${retryNote ? " " + retryNote : ""}`,
        },
        ...req.history,
      ],
      maxTokens,
    );
    const trimmed = raw.trim();
    return trimmed || null;
  };

  let first: string | null;
  try {
    first = await askOnce("");
  } catch {
    return { ok: false, code: "UNAVAILABLE" };
  }
  if (!first) return { ok: false, code: "UNAVAILABLE" };
  // A reply naming a chapter or verse was not given any verse to quote, so it may be wrong: ask once more without one.
  if (citesVerse(first)) {
    try {
      first = await askOnce("Your previous reply named a chapter or verse number. Write it again without naming any chapter, verse or shloka number.");
    } catch {
      return { ok: false, code: "UNAVAILABLE" };
    }
    if (!first || citesVerse(first)) {
      deps.reject("unverified-reference");
      return { ok: false, code: "UNVERIFIED" };
    }
  }
  if (isInLanguage(first, req.language)) return { ok: true, action: "REPLY", reply: first };

  let second: string | null;
  try {
    second = await askOnce(`Your previous reply was not written in ${info.english}. Write the whole reply again, entirely in ${info.english} (${info.native}), in its own script.`);
  } catch {
    return { ok: false, code: "UNAVAILABLE" };
  }
  if (!second) return { ok: false, code: "UNAVAILABLE" };
  if (citesVerse(second)) {
    deps.reject("unverified-reference");
    return { ok: false, code: "UNVERIFIED" };
  }
  if (isInLanguage(second, req.language)) return { ok: true, action: "REPLY", reply: second };
  deps.reject("wrong-language");
  return { ok: false, code: "WRONG_LANGUAGE" };
}

