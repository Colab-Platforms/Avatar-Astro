import type { Request, Response } from "express";
import prisma from "@root/prisma.js";
import { buildTodayPanchang } from "../gemstone/panchang.today.js";
import { parseCalendar } from "../guru/guru.calendar.js";
import { getExecutionId, releaseToolExecution, reserveToolExecution, settleToolExecution } from "../payment/toolBilling.service.js";
import { TOOL_KEYS } from "../payment/toolKeys.js";
import { ApiError } from "../../utils/ApiError.js";
import { groqChat } from "../../utils/groqChat.js";
import { requestLanguage } from "../../utils/responseLanguage.js";
import { answerKarma, parseKarmaRequest, type KarmaDeps } from "./karma.service.js";

/**
 * POST /api/inner-voice/karma/reply
 * Server-side Know Your Karma reply: builds prompt with today's calculated calendar,
 * bills chat.karma, checks language and safety rules, and records rejections.
 */
export async function karmaReply(req: Request, res: Response) {
  const lang = requestLanguage(req) ?? "en";
  const parsed = parseKarmaRequest(req.body, lang);
  if (typeof parsed === "string") return res.status(400).json({ success: false, error: parsed });

  const userId = req.user!.id;
  const executionId = getExecutionId(req);
  let billed: Awaited<ReturnType<typeof reserveToolExecution>> | null = null;
  try {
    billed = await reserveToolExecution(userId, TOOL_KEYS.CHAT_KARMA, executionId);
    if (billed.alreadySettled) return res.json(billed.execution!.resultPayload);
  } catch (err) {
    if (err instanceof ApiError) return res.status(err.statusCode).json({ success: false, code: "BILLING", error: err.message });
    throw err;
  }

  const deps: KarmaDeps = {
    calendar: async () => parseCalendar(buildTodayPanchang(new Date())),
    complete: (messages, maxTokens) => groqChat({ messages, maxTokens, temperature: 0.5, json: true }),
    reject: (reason) => void prisma.kbRejection.create({ data: { feature: "karma", reason } }).catch(() => {}),
  };

  try {
    const out = await answerKarma(parsed, deps);
    if (!out.ok) {
      if (billed && !billed.skip) await releaseToolExecution(executionId, "FAILED").catch(() => {});
      return res.status(502).json({ success: false, code: out.code, language: lang });
    }
    const result = { success: true, data: out.answer };
    if (billed && !billed.skip) await settleToolExecution(executionId, result);
    return res.json(result);
  } catch (err: any) {
    if (billed && !billed.skip) await releaseToolExecution(executionId, "FAILED").catch(() => {});
    console.error("Karma reply error:", err?.name ?? err?.message);
    return res.status(502).json({ success: false, code: "UNAVAILABLE" });
  }
}

