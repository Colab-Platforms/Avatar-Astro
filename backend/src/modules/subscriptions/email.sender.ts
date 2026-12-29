// The only file that talks to the email provider, and the switch that keeps it quiet.
import { APP_NAME, FROM_EMAIL, getFrontendUrl, resend } from "@/utils/mailer.js";

const TIMEOUT_MS = 10_000;

export interface OutgoingEmail { key: string; to: string; subject: string; html: string; text: string }
/**
 * retry: `maybeSent` when the email may have gone out all the same, `stop` when the next one would fail as well.
 * accepted: Resend has already taken an email with this key, so it must not go out again.
 */
export type SendResult = { kind: "sent"; id: string | null } | { kind: "accepted" } | { kind: "refused"; error: string } | { kind: "retry"; error: string; maybeSent: boolean; stop: boolean };
export type EmailSender = (mail: OutgoingEmail) => Promise<SendResult>;

export type EmailStatus = "ON" | "OFF" | "NOT_CONFIGURED" | "LOCAL_LINKS";
/** Several developers share one database, so a server whose links lead to localhost must never write to customers. */
export function emailStatus({ enabled = process.env.SUBSCRIPTION_EMAILS_ENABLED, configured = !!(resend && FROM_EMAIL), base = getFrontendUrl() }: { enabled?: string; configured?: boolean; base?: string } = {}): EmailStatus {
  if (enabled !== "true") return "OFF";
  if (!configured) return "NOT_CONFIGURED";
  return base.startsWith("https://") ? "ON" : "LOCAL_LINKS";
}

type Classified = { kind: "accepted" } | { kind: "refused" } | { kind: "retry"; maybeSent: boolean; stop: boolean };
/** By name and status only. Resend's messages can quote the address, so they are neither stored nor logged. */
export function classify({ name, statusCode: s }: { name: string; statusCode: number | null }): Classified {
  if (name === "invalid_idempotent_request") return { kind: "accepted" };
  if (s === null || s >= 500) return { kind: "retry", maybeSent: true, stop: true };
  if (s === 409) return { kind: "retry", maybeSent: true, stop: false };
  if (s === 401 || s === 429) return { kind: "retry", maybeSent: false, stop: true };
  if (s === 403) return { kind: "retry", maybeSent: false, stop: false };
  return { kind: "refused" };
}

const viaResend: EmailSender = async ({ key, to, subject, html, text }) => {
  let timer: NodeJS.Timeout | undefined;
  try {
    const replyTo = process.env.SUPPORT_EMAIL?.trim();
    const { data, error } = await Promise.race([
      resend!.emails.send({ from: `${APP_NAME} <${FROM_EMAIL}>`, to, subject, html, text, ...(replyTo ? { replyTo } : {}) }, { idempotencyKey: key }),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), TIMEOUT_MS); }),
    ]);
    return error ? { ...classify(error), error: error.name } : { kind: "sent", id: data.id };
  } catch {
    return { kind: "retry", error: "no_answer", maybeSent: true, stop: true };
  } finally {
    clearTimeout(timer);
  }
};

let testSender: EmailSender | null = null;
/** Tests hand in their own sender, so no test can ever reach a real mailbox. */
export const setEmailSenderForTest = (sender: EmailSender | null) => { testSender = sender; };
/** Null while sending is off: the emails then wait in the database. */
export const emailSender = (): EmailSender | null => testSender ?? (emailStatus() === "ON" ? viaResend : null);
