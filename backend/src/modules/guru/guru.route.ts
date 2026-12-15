import type { Request, Response } from "express";
import prisma from "@root/prisma.js";
import { consumeDailyChatSession } from "../../utils/dailyChatSession.js";
import { guruChartFromProfile } from "../gemstone/chart.guru.js";
import { buildTodayPanchang } from "../gemstone/panchang.today.js";
import { CENTRAL_PROFILE_SELECT, toCentralProfile } from "../me/userProfile.js";
import { searchKnowledge } from "../knowledge/knowledge.service.js";
import { getExecutionId, reserveToolExecution, settleToolExecution, releaseToolExecution } from "../payment/toolBilling.service.js";
import { TOOL_KEYS } from "../payment/toolKeys.js";
import { ApiError } from "../../utils/ApiError.js";
import { groqChat } from "../../utils/groqChat.js";
import { parseCalendar } from "./guru.calendar.js";
import { memoryFor } from "./guru.memory.js";
import { parseGuruRequest } from "./guru.request.js";
import { screenAndQueue } from "./guru.screen.js";
import { answerGuru, type ChatMessage, type GuruDeps } from "./guru.service.js";

const STATUS: Record<string, number> = { UNAVAILABLE: 502, UNREADABLE: 502, UNVERIFIED: 502, WRONG_LANGUAGE: 502 };

/**
 * POST /api/inner-voice/guru/reply: one AI Guru message, entirely on the server.
 * screen → daily limit → billing → verses, calendar and chart → model → checks → reply.
 * The browser sends only the message, the recent history and a few choices; the prompt never leaves the server.
 */
export async function guruReply(req: Request, res: Response) {
  const parsed = parseGuruRequest(req.body);
  if (typeof parsed === "string") return res.status(400).json({ success: false, error: parsed });
  const userId = req.user!.id;
  const lastGuru = [...parsed.history].reverse().find((h) => h.role === "assistant")?.content;

  // 1. Screening: contact requests, "are you human?" and off-topic messages get a fixed reply and use nothing.
  let screened;
  try {
    screened = await screenAndQueue(userId, parsed.message, lastGuru);
  } catch (err: any) {
    console.error("Guru screen error:", err?.message);
    return res.status(500).json({ success: false, code: "SCREEN_FAILED", error: "Could not process your message. Please try again." });
  }
  if (screened.action !== "ALLOW") return res.json({ success: true, data: screened });

  // 2. Free daily timer, only for users without credits. Counted here so it cannot be skipped.
  let session;
  try {
    session = await consumeDailyChatSession(userId, new Date());
  } catch (err: any) {
    console.error("Guru session error:", err?.message);
    return res.status(500).json({ success: false, code: "SESSION_FAILED", error: "Failed to start chat session" });
  }
  if (!session.allowed) {
    return res.status(429).json({ success: false, code: "DAILY_CHAT_LIMIT_REACHED", message: "Your daily AI astrology chat limit has been reached.", data: session });
  }

  // 3. Billing: users with credits are charged when a price for chat.guru is switched on; released if no reply is shown.
  //    A message covered by the free timer is not charged.
  const executionId = getExecutionId(req);
  let billed: Awaited<ReturnType<typeof reserveToolExecution>> | null = null;
  try {
    if (session.charge) billed = await reserveToolExecution(userId, TOOL_KEYS.CHAT_GURU, executionId);
    if (billed?.alreadySettled) return res.json(billed.execution!.resultPayload);
  } catch (err) {
    if (err instanceof ApiError) return res.status(err.statusCode).json({ success: false, code: "BILLING", error: err.message });
    throw err;
  }

  const user = await prisma.user.findFirst({ where: { id: userId, isActive: true, isDeleted: false }, select: CENTRAL_PROFILE_SELECT }).catch(() => null);
  const deps: GuruDeps = {
    search: (q) => searchKnowledge({ query: q.query, lang: q.lang, types: q.types as any, factKeys: q.factKeys, limit: q.limit, perBook: q.perBook }),
    // gpt-oss thinks before it answers, so the budget is well above the short JSON it returns.
    // Optional second model call that re-checks the search results; search alone is used unless KB_RERANK=on.
    ...(process.env.KB_RERANK !== "on" ? {} : { judge: (messages: ChatMessage[]) => groqChat({ messages, maxTokens: 1500, temperature: 0, json: true }) }),
    chart: async () => (user ? guruChartFromProfile(toCentralProfile(user)) : null),
    calendar: async () => parseCalendar(buildTodayPanchang(new Date())),
    complete: (messages, maxTokens) => groqChat({ messages, maxTokens, temperature: 0.5, json: true }),
    reject: (reason) => void prisma.kbRejection.create({ data: { feature: "guru", reason } }).catch(() => {}),
  };

  try {
    const hasBirthDetails = !!user?.dateOfBirth && user.birthLatitude != null;
    const memory = await memoryFor(parsed.history.length === 0, {
      load: () => prisma.ivProfile.findUnique({ where: { userId }, select: { memory: true, memoryOn: true, memoryUpTo: true } }),
      pastSince: async (after, limit) => {
        const current = req.header("x-conversation-id") ?? undefined;
        const rows = await prisma.conversation.findMany({
          where: { userId, feature: "ai-guru", ...(after ? { lastMessageAt: { gt: after } } : {}), ...(current ? { id: { not: current } } : {}) },
          // By last message, so an earlier chat that was reopened and continued is read again.
          orderBy: { lastMessageAt: "desc" },
          take: limit,
          select: { lastMessageAt: true, messages: { where: { role: "user" }, orderBy: { createdAt: "desc" }, take: 12, select: { content: true } } },
        });
        return rows.reverse().map((r) => ({ createdAt: r.lastMessageAt, userMessages: r.messages.map((m) => m.content).reverse() }));
      },
      save: async (memory, upTo) => {
        await prisma.ivProfile.upsert({ where: { userId }, create: { userId, memory, memoryUpTo: upTo }, update: { memory, memoryUpTo: upTo } });
      },
      summarise: (messages) => groqChat({ messages, maxTokens: 700, temperature: 0.2 }),
    }).catch(() => "");
    const outcome = await answerGuru(parsed, user?.firstName ?? null, deps, hasBirthDetails, memory);
    if (!outcome.ok) {
      if (billed && !billed.skip) await releaseToolExecution(executionId, "FAILED");
      return res.status(STATUS[outcome.code]).json({ success: false, code: outcome.code, data: { session } });
    }
    const result = { success: true, data: { action: "REPLY", reply: outcome.turn, session } };
    if (billed && !billed.skip) await settleToolExecution(executionId, result);
    return res.json(result);
  } catch (err: any) {
    if (billed && !billed.skip) await releaseToolExecution(executionId, "FAILED").catch(() => {});
    console.error("Guru reply error:", err?.name);
    return res.status(502).json({ success: false, code: "UNAVAILABLE", data: { session } });
  }
}
