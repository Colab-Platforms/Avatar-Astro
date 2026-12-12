import { API_BASE_URL } from "@/lib/api";
import { authedFetch, SignInRequiredError } from "@/lib/authedFetch";
import type { TodayCalendar } from "@/lib/karmaCalendar";
import i18n from "@/i18n";
import { replyLanguage } from "@/i18n/aiLanguage";
import type { LocaleCode } from "@/i18n/languages";

export const MIN_SITUATION_CHARS = 3;
export const MAX_SITUATION_CHARS = 1500;

/** A short, plain-language answer. An empty field is never shown. */
export interface KarmaAnswer {
  thought: string;
  action: string;
  remember: string;
}

export class KarmaReadingError extends Error {}

export interface KarmaTurn {
  question: string;
  answer: KarmaAnswer;
}

const ERROR_KEYS: Record<string, string> = { CHECK_FAILED: "bad", WRONG_LANGUAGE: "wrongLanguage" };

/**
 * One Know Your Karma reply (POST /inner-voice/karma/reply). The prompt, today's calendar, billing and the reply checks
 * are all on the server. Throws KarmaReadingError with a message (in the reply language) that is safe to show.
 */
export async function askKarma(question: string, _calendar: TodayCalendar | null, previous: KarmaTurn[] = [], lang: LocaleCode = replyLanguage()): Promise<KarmaAnswer> {
  const err = (key: string) => new KarmaReadingError(i18n.t(`karma.errors.${key}`, { lng: lang }));
  let res: Response;
  try {
    res = await authedFetch(`${API_BASE_URL}/inner-voice/karma/reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: question.trim().slice(0, MAX_SITUATION_CHARS), previous: previous.slice(-2), language: lang }),
    });
  } catch (e) {
    if (e instanceof SignInRequiredError) throw err("signIn");
    throw err("network");
  }
  if (res.status === 429) throw err("rate");
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    if (data?.code === "BILLING" && typeof data.error === "string") throw new KarmaReadingError(data.error);
    throw err(ERROR_KEYS[data?.code] ?? "unavailable");
  }
  const a = data.data;
  if (typeof a?.thought !== "string" || typeof a?.action !== "string") throw err("bad");
  return { thought: a.thought, action: a.action, remember: typeof a.remember === "string" ? a.remember : "" };
}
