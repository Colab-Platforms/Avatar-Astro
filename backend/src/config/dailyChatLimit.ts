/**
 * Centralized rules for the Inner Voice chat free-tier timer (/inner-voice/chat).
 * Change these two values to retune the limit; nothing else should hardcode them.
 */
export const DAILY_CHAT_DURATION_SECONDS = 300;
export const DAILY_CHAT_TIMEZONE = "Asia/Kolkata";

/**
 * The length of a new session. DAILY_CHAT_SECONDS lengthens it for local testing only; it is ignored in production.
 * Read when used, because the environment file is loaded after this module is imported.
 */
export function dailyChatSeconds(): number {
  const local = Number(process.env.DAILY_CHAT_SECONDS);
  return process.env.NODE_ENV !== "production" && Number.isInteger(local) && local > 0 ? local : DAILY_CHAT_DURATION_SECONDS;
}
