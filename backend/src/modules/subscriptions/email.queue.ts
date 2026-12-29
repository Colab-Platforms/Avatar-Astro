// Emails about a purchase, written in the same transaction as the change they report. Nothing here sends anything.
import type { Tx } from "./locks.js";
import { jobDue } from "./scheduler.js";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** The transaction that writes the row must have ended before the worker looks for it. */
const COMMIT_MS = 6_000;

const PARCEL_TYPES = ["PARCEL_SENT", "TRACKING_CHANGED", "PARCEL_DELIVERED", "PARCEL_PROBLEM", "PARCEL_RETURNED"] as const;
const DETAILS_TYPES = ["GIFT_REMINDER", "DETAILS_RECEIVED", "DETAILS_QUESTION"] as const;
export const EMAIL_TYPES = ["SUBSCRIPTION_ACTIVE", "ACTIVATION_DELAYED", "PAYMENT_UNDER_REVIEW", ...DETAILS_TYPES, ...PARCEL_TYPES, "REFUND"] as const;
export type EmailType = (typeof EMAIL_TYPES)[number];
export type ParcelEmail = (typeof PARCEL_TYPES)[number];

const DEFAULT_REMINDERS = [24, 72, 168];

/** Hours after which we remind, counted from when we started waiting. "off" sends none; anything unreadable means the default. */
export function reminderHours(setting = process.env.SUBSCRIPTION_REMINDER_HOURS): number[] {
  if (!setting?.trim()) return DEFAULT_REMINDERS;
  if (setting.trim().toLowerCase() === "off") return [];
  const hours = setting.split(",").map((h) => (/^\s*\d{1,4}\s*$/.test(h) ? Number(h) : 0));
  if (hours.every((h, i) => h > (hours[i - 1] ?? 0))) return hours;
  console.warn("[subscriptions] SUBSCRIPTION_REMINDER_HOURS is not a rising list of hours, using", DEFAULT_REMINDERS.join(","));
  return DEFAULT_REMINDERS;
}

type Receiver = { id: string; contactEmail: string };

/** `about` names the fact being reported. The same type about the same fact can exist only once. */
export async function queueEmail(tx: Tx, order: Receiver, type: EmailType, about: string, delayMs = 0): Promise<void> {
  const nextAttemptAt = new Date(Date.now() + delayMs);
  await tx.emailOutbox.createMany({ data: [{ dedupeKey: `${type}:${about}`, type, recipient: order.contactEmail, orderId: order.id, nextAttemptAt }], skipDuplicates: true });
  jobDue(new Date(nextAttemptAt.getTime() + COMMIT_MS));
}

/** Emails that are no longer true. One that has already gone out cannot be taken back, so it stays as it is. */
export async function dropEmails(tx: Tx, orderId: string, types?: readonly EmailType[]): Promise<void> {
  await tx.emailOutbox.updateMany({ where: { orderId, state: "PENDING", ...(types ? { type: { in: [...types] } } : {}) }, data: { state: "CANCELLED", nextAttemptAt: null } });
}

/** Reminder `n` (from 0) of one waiting period. The next one is queued only after this one has gone out. */
export async function queueReminder(tx: Tx, order: Receiver, period: number, n = 0): Promise<void> {
  const hours = reminderHours();
  if (n < hours.length) await queueEmail(tx, order, "GIFT_REMINDER", `${order.id}:${period}:${n}`, (hours[n] - (hours[n - 1] ?? 0)) * HOUR);
}
/** The period and number of a reminder, from its key. */
export function reminderOf(dedupeKey: string): { period: number; n: number } {
  const [period, n] = dedupeKey.split(":").slice(-2).map(Number);
  return { period, n };
}

/** We wait for the customer, from this revision of the parcel on. */
export async function waitForDetails(tx: Tx, order: Receiver, revision: number, asked = false): Promise<void> {
  await dropEmails(tx, order.id, DETAILS_TYPES);
  if (asked) await queueEmail(tx, order, "DETAILS_QUESTION", `${order.id}:${revision}`);
  await queueReminder(tx, order, revision);
}
/** A short pause, so that correcting something straight away gives one email and not two. */
export async function detailsReceived(tx: Tx, order: Receiver, revision: number): Promise<void> {
  await dropEmails(tx, order.id, DETAILS_TYPES);
  await queueEmail(tx, order, "DETAILS_RECEIVED", `${order.id}:${revision}`, 5 * MINUTE);
}
/** Only the newest step of a parcel is worth telling. */
export async function parcelMoved(tx: Tx, order: Receiver, revision: number, type: ParcelEmail): Promise<void> {
  await dropEmails(tx, order.id, PARCEL_TYPES);
  await queueEmail(tx, order, type, `${order.id}:${revision}`);
}
/** An email that has not been tried yet will show the new details by itself. */
export async function trackingChanged(tx: Tx, order: Receiver, revision: number): Promise<void> {
  const about: EmailType[] = ["PARCEL_SENT", "TRACKING_CHANGED"];
  if (await tx.emailOutbox.count({ where: { orderId: order.id, type: { in: about }, state: "PENDING", attempts: 0 } })) return;
  await dropEmails(tx, order.id, about);
  await queueEmail(tx, order, "TRACKING_CHANGED", `${order.id}:${revision}`);
}
