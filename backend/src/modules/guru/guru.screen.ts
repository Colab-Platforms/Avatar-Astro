import prisma from "@root/prisma.js";
import { screenMessage, ESCALATION_REPLY, OFF_TOPIC_REPLY } from "../../utils/chatScreening.js";

const MAX_PENDING_PER_USER = 5;

export type ScreenOutcome = { action: "ALLOW" } | { action: "OFF_TOPIC" | "ESCALATED"; reply: string };

/**
 * Personal-contact requests and "are you human?" probes are stored in chat_escalations for the super admin and get a fixed reply;
 * off-topic messages get a fixed refusal. Neither reaches the AI or uses the daily timer. Throws when screening fails, so a
 * failure never falls through to the AI.
 */
export async function screenAndQueue(userId: string, message: string, lastGuruReply?: string): Promise<ScreenOutcome> {
  const result = await screenMessage(message, lastGuruReply);
  if (result.action === "ALLOW") return { action: "ALLOW" };
  if (result.action === "OFF_TOPIC") return { action: "OFF_TOPIC", reply: result.reply || OFF_TOPIC_REPLY };
  const pending = await prisma.chatEscalation.count({ where: { userId, status: "PENDING" } });
  if (pending < MAX_PENDING_PER_USER) await prisma.chatEscalation.create({ data: { userId, message, reason: result.reason } });
  return { action: "ESCALATED", reply: result.reply || ESCALATION_REPLY };
}
