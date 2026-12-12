import { API_BASE_URL } from "@/lib/api";
import { authedFetch, SignInRequiredError } from "@/lib/authedFetch";
import i18n from "@/i18n";
import { chosenLanguage } from "@/i18n/aiLanguage";

export const MAX_SITUATION_CHARS = 600;

/** A verse from the curated catalog plus the AI-written personal reflection. */
export interface WisdomResult {
  verified: true;
  id: string;
  source: string;
  chapter: string;
  devanagari: string;
  transliteration: string;
  meaning: string;
  context: string;
  application: string;
  deeperWisdom: string;
  action: string;
  reflectionQuestion: string;
}

export class ShlokaError extends Error {}

export function shareText(r: { source?: string; chapter?: string; devanagari?: string; transliteration?: string; meaning?: string }): string {
  return [`${r.source ?? ""} ${r.chapter ?? ""}`.trim(), r.devanagari, r.transliteration, r.meaning].filter(Boolean).join("\n\n");
}

/**
 * One Sacred Shloka reflection (POST /inner-voice/shloka/reply). The server picks from the verse catalog, writes the
 * reflection and checks it. `language` is sent only when the visitor chose one.
 */
export async function fetchWisdom(situation: string, scripture: string): Promise<WisdomResult> {
  const language = chosenLanguage();
  const err = (key: string) => new ShlokaError(i18n.t(key, language ? { lng: language } : {}));
  let res: Response;
  try {
    res = await authedFetch(`${API_BASE_URL}/inner-voice/shloka/reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ situation: situation.trim().slice(0, MAX_SITUATION_CHARS), scripture, language }),
    });
  } catch (e) {
    throw err(e instanceof SignInRequiredError ? "karma.shloka.signIn" : "karma.shloka.network");
  }
  if (res.status === 429) throw err("karma.shloka.rate");
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    if (data?.code === "BILLING" && typeof data.error === "string") throw new ShlokaError(data.error);
    if (data?.code === "WRONG_LANGUAGE") throw err("guru.errors.wrongLanguage");
    if (data?.code === "NO_MATCH" || data?.code === "UNVERIFIED") throw err("karma.shloka.noMatch");
    throw err("karma.shloka.unavailable");
  }
  if (typeof data.data?.id !== "string" || typeof data.data?.application !== "string") throw err("karma.shloka.noMatch");
  return data.data as WisdomResult;
}
