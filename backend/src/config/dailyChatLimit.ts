/**
 * Centralized rules for the Inner Voice chat free-tier timer (/inner-voice/chat).
 * Change these two values to retune the limit; nothing else should hardcode them.
 */
export const DAILY_CHAT_DURATION_SECONDS = 300;
export const DAILY_CHAT_TIMEZONE = "Asia/Kolkata";

/**
 * The length of a new free session, in seconds: DAILY_CHAT_SECONDS from the environment when it is a whole number above 0,
 * otherwise 5 minutes. A session always ends by midnight in DAILY_CHAT_TIMEZONE, whatever this value is.
 * Read when used, because the environment file is loaded after this module is imported.
 */
export function dailyChatSeconds(): number {
  const fromEnv = Number(process.env.DAILY_CHAT_SECONDS);
  return Number.isInteger(fromEnv) && fromEnv > 0 ? fromEnv : DAILY_CHAT_DURATION_SECONDS;
}

/**
 * DAILY_CHAT_TIMER=off removes the free-session timer (set it only in a developer's own .env): no session is started or
 * stored, the chat is never blocked and no countdown is shown. Any other value, or no value (production), keeps the timer on.
 */
export function dailyChatTimerOn(): boolean {
  return process.env.DAILY_CHAT_TIMER?.trim().toLowerCase() !== "off";
}

/** Developer mode: the timer is switched off outside production, so AI Guru also asks for no credits. */
export function guruDevMode(): boolean {
  return !dailyChatTimerOn() && process.env.NODE_ENV !== "production";
}
