import { API_BASE_URL } from "@/lib/api";
import { authedFetch } from "@/lib/authedFetch";
import i18n from "@/i18n";
import type { LocaleCode } from "@/i18n/languages";

export class VoiceChatError extends Error {}

export interface VoiceTurn { role: "user" | "assistant"; content: string }

/**
 * One reply from Pandit Ji in the Voice Consultation (POST /inner-voice/voice/reply).
 * Prompt construction, screening and chosen-language checks all run on the server.
 */
export async function askPandit(history: VoiceTurn[], language: LocaleCode): Promise<string> {
  let res: Response;
  try {
    res = await authedFetch(`${API_BASE_URL}/inner-voice/voice/reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ history, language }),
    });
  } catch (e) {
    console.warn("[voice] request did not reach the server:", (e as Error)?.name, (e as Error)?.message);
    throw new VoiceChatError(i18n.t("voice.replyFailed", { lng: language }));
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    console.warn("[voice] reply failed: HTTP", res.status, data?.code ?? data?.error ?? "no body");
    if (data?.code === "WRONG_LANGUAGE") throw new VoiceChatError(i18n.t("guru.errors.wrongLanguage", { lng: language }));
    // Voice shares the AI Guru free daily timer.
    if (res.status === 429 || data?.code === "DAILY_CHAT_LIMIT_REACHED") throw new VoiceChatError(i18n.t("guru.limit.reached", { lng: language }));
    if (data?.code === "BILLING" && typeof data.error === "string") throw new VoiceChatError(data.error);
    throw new VoiceChatError(i18n.t("voice.replyFailed", { lng: language }));
  }
  const reply = String(data?.data?.reply ?? "").trim();
  if (!reply) throw new VoiceChatError(i18n.t("voice.replyFailed", { lng: language }));
  return reply;
}
