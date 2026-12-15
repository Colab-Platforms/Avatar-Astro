import { API_BASE_URL } from "@/lib/api";
import { authedFetch, SignInRequiredError } from "@/lib/authedFetch";
import { DailyChatLimitError, type DailyChatSession } from "@/lib/dailyChatLimit";
import i18n from "@/i18n";
import type { LocaleCode } from "@/i18n/languages";

/**
 * AI Guru text chat. The reply is written entirely on the server (POST /inner-voice/guru/reply): screening, the daily limit,
 * billing, verses, the birth chart, the prompt, the model call and the checks all happen there. The browser sends only the
 * message, recent history and the user's choices, and never sees the prompt.
 */

export const MAX_GURU_INPUT_CHARS = 1000;
/** Only the most recent turns are sent; the server applies the same limit. */
export const MAX_HISTORY_MESSAGES = 14;

export interface GuruBasis {
  sources: string[];
  verses: string[];
  story?: string;
  calendar?: string;
  chartFacts: string[];
  keys?: string[];
}

export interface GuruTurn {
  type: "greeting" | "gathering";
  message: string;
  progress?: number;
  readyForDiagnosis?: boolean;
  basis?: GuruBasis;
  /** Set when the exchange was saved: pass it back to keep the same conversation. */
  conversationId?: string;
}

export class GuruChatError extends Error {}

export interface GuruRating {
  rating: 1 | -1;
  reason?: "off-topic" | "not-useful" | "wrong";
  keys: string[];
  question?: string;
  reply?: string;
}

/** A thumbs up or down on one reply. Throws when it could not be saved. */
export async function rateGuruReply(rating: GuruRating): Promise<void> {
  const res = await authedFetch(`${API_BASE_URL}/inner-voice/guru/feedback`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(rating),
  });
  if (!res.ok) throw new GuruChatError(i18n.t("guru.errors.unavailable"));
}

export interface GuruAsk {
  message: string;
  history: { role: "user" | "assistant"; content: string }[];
  language: LocaleCode;
  useChart: boolean;
  topicId?: string | null;
  /** Expertise areas of the chosen profile: an emphasis only. */
  focus?: string[];
  handoff?: { featureName: string; context: string } | null;
  conversationId?: string;
}

export type GuruResult =
  | { action: "REPLY"; turn: GuruTurn; session: DailyChatSession | null }
  | { action: "ESCALATED" | "OFF_TOPIC"; reply: string };

export function trimHistory<T>(history: T[]): T[] {
  return history.length > MAX_HISTORY_MESSAGES ? history.slice(-MAX_HISTORY_MESSAGES) : history;
}

const ERROR_KEYS: Record<string, string> = {
  WRONG_LANGUAGE: "guru.errors.wrongLanguage",
  UNREADABLE: "guru.errors.incomplete",
  UNVERIFIED: "guru.errors.unverified",
  UNAVAILABLE: "guru.errors.unavailable",
  SCREEN_FAILED: "guru.errors.screenFailed",
  SESSION_FAILED: "guru.limit.startFailed",
};

export async function askGuru(ask: GuruAsk): Promise<GuruResult> {
  let res: Response;
  try {
    res = await authedFetch(`${API_BASE_URL}/inner-voice/guru/reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(ask.conversationId ? { "x-conversation-id": ask.conversationId } : {}) },
      body: JSON.stringify({
        ...ask,
        message: ask.message.slice(0, MAX_GURU_INPUT_CHARS),
        history: trimHistory(ask.history),
      }),
    });
  } catch (e) {
    if (e instanceof SignInRequiredError) throw new GuruChatError(i18n.t("common.signInToContinue"));
    throw new GuruChatError(i18n.t("guru.errors.network"));
  }
  const data = await res.json().catch(() => null);
  if (data?.code === "DAILY_CHAT_LIMIT_REACHED") {
    throw new DailyChatLimitError(i18n.language === "en" ? data?.message || i18n.t("guru.limit.reached") : i18n.t("guru.limit.reached"), (data?.data as DailyChatSession) ?? null);
  }
  if (res.status === 429) throw new GuruChatError(i18n.t("guru.errors.tooMany"));
  if (data?.code === "BILLING" && typeof data.error === "string") throw new GuruChatError(data.error);
  if (!res.ok || !data?.success) {
    throw new GuruChatError(i18n.t(ERROR_KEYS[data?.code] ?? "guru.errors.unavailable", { lng: ask.language }));
  }
  const out = data.data;
  if (out?.action === "ESCALATED" || out?.action === "OFF_TOPIC") return { action: out.action, reply: String(out.reply ?? "") };
  if (out?.action !== "REPLY" || typeof out.reply?.message !== "string") throw new GuruChatError(i18n.t("guru.errors.incomplete"));
  const savedId = res.headers?.get?.("X-Conversation-Id");
  return { action: "REPLY", turn: savedId ? { ...out.reply, conversationId: savedId } : out.reply, session: out.session ?? null };
}
