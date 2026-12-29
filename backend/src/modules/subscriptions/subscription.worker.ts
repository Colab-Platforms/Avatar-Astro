// Background work for offer purchases: saved webhooks, unresolved payments and emails. All state is in the database, so a restart loses nothing. Started from server.ts only.
import prisma from "@root/prisma.js";
import { nextEmailAt, sendDueEmails } from "./email.worker.js";
import { workOnOrder } from "./payment.check.js";
import { createScheduler, onJobDue, type PassResult } from "./scheduler.js";
import { isBusy, processEvent } from "./subscription.webhook.js";

export { isBusy };

const BATCH = 20;

/** Does everything that is due, up to a limit, and says when to come back. Several passes at once are safe. */
export async function runPass(): Promise<PassResult> {
  const now = new Date();
  let worked = 0;
  const events = await prisma.paymentWebhookEvent.findMany({ where: { nextAttemptAt: { lte: now } }, orderBy: { nextAttemptAt: "asc" }, take: BATCH, select: { eventId: true } });
  for (const { eventId } of events) if (await attempt(() => processEvent(eventId), eventId)) worked++;
  const orders = await prisma.subscriptionOrder.findMany({ where: { nextCheckAt: { lte: now } }, orderBy: { nextCheckAt: "asc" }, take: BATCH, select: { id: true } });
  for (const { id } of orders) if (await attempt(() => workOnOrder(id), id)) worked++;

  worked += await sendDueEmails(); // last, so that slow email never holds up a payment

  const [event, order, email] = await Promise.all([
    prisma.paymentWebhookEvent.findFirst({ where: { nextAttemptAt: { not: null } }, orderBy: { nextAttemptAt: "asc" }, select: { nextAttemptAt: true } }),
    prisma.subscriptionOrder.findFirst({ where: { nextCheckAt: { not: null } }, orderBy: { nextCheckAt: "asc" }, select: { nextCheckAt: true } }),
    nextEmailAt(),
  ]);
  const due = [event?.nextAttemptAt, order?.nextCheckAt, email].filter((d): d is Date => !!d).sort((a, b) => a.getTime() - b.getTime());
  return { worked, nextDueAt: due[0] ?? null };
}

/** One broken job must not stop the others. It has already been moved to a later time, so it will be tried again. */
async function attempt(job: () => Promise<boolean>, id: string): Promise<boolean> {
  try {
    return await job();
  } catch (err) {
    console.error("[subscriptions] job failed:", id, err instanceof Error ? err.message : err);
    return true;
  }
}

let scheduler: ReturnType<typeof createScheduler> | null = null;

export function startSubscriptionWorker(): void {
  if (scheduler) return;
  const idleMs = Number(process.env.SUBSCRIPTION_WORKER_IDLE_MS) > 0 ? Number(process.env.SUBSCRIPTION_WORKER_IDLE_MS) : 30 * 60_000;
  scheduler = createScheduler({ idleMs, run: runPass });
  onJobDue((at) => scheduler?.wakeAt(at));
  scheduler.start();
}

export async function stopSubscriptionWorker(): Promise<void> {
  onJobDue(null);
  await scheduler?.stop();
  scheduler = null;
}
