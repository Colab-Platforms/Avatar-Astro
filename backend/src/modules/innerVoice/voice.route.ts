import type { Request, Response } from "express";
import prisma from "@root/prisma.js";
import { screenAndQueue } from "../guru/guru.screen.js";
import { getExecutionId, releaseToolExecution, reserveToolExecution, settleToolExecution } from "../payment/toolBilling.service.js";
import { TOOL_KEYS } from "../payment/toolKeys.js";
import { ApiError } from "../../utils/ApiError.js";
import { consumeDailyChatSession } from "../../utils/dailyChatSession.js";
import { groqChat } from "../../utils/groqChat.js";
import { requestLanguage } from "../../utils/responseLanguage.js";
import { answerVoice, parseVoiceRequest, type VoiceDeps } from "./voice.service.js";

/**
 * POST /api/inner-voice/voice/reply
 * Server-side Voice Consultation reply (Pandit Rameshwar Ji):
 * screens contact/off-topic messages, builds prompt on server, verifies chosen language.
 */
export async function voiceReply(req: Request, res: Response) {
  const lang = requestLanguage(req) ?? "en";
  const parsed = parseVoiceRequest(req.body, lang);
  if (typeof parsed === "string") return res.status(400).json({ success: false, error: parsed });

  const userId = req.user!.id;
  const executionId = getExecutionId(req);
  // Set inside admit(); typed this way so TypeScript does not assume it stays null.
  let billed = null as Awaited<ReturnType<typeof reserveToolExecution>> | null;
  const deps: VoiceDeps = {
    screen: (msg, last) => screenAndQueue(userId, msg, last),
    // Same rule as the AI Guru chat: the free daily timer without credits, billing (when chat.voice has a price) with them.
    admit: async () => {
      const session = await consumeDailyChatSession(userId, new Date(), TOOL_KEYS.CHAT_VOICE);
      if (!session.allowed) return { ok: false, code: "LIMIT", detail: session };
      try {
        if (session.charge) billed = await reserveToolExecution(userId, TOOL_KEYS.CHAT_VOICE, executionId);
      } catch (err) {
        if (err instanceof ApiError) return { ok: false, code: "BILLING", detail: err.message };
        throw err;
      }
      return { ok: true };
    },
    complete: (messages, maxTokens) => groqChat({ messages, maxTokens, temperature: 0.6 }),
    reject: (reason) => void prisma.kbRejection.create({ data: { feature: "voice", reason } }).catch(() => {}),
  };

  try {
    const out = await answerVoice(parsed, deps);
    if (!out.ok) {
      // One line for every failed reply, so the cause can be read from the server log. No message text is logged.
      console.error("[voice] reply failed:", out.code, "language", lang, out.code === "BILLING" ? out.detail : "");
      if (billed && !billed.skip) await releaseToolExecution(executionId, "FAILED").catch(() => {});
      if (out.code === "LIMIT") {
        return res.status(429).json({ success: false, code: "DAILY_CHAT_LIMIT_REACHED", message: "Your daily AI astrology chat limit has been reached.", data: out.detail });
      }
      if (out.code === "BILLING") return res.status(402).json({ success: false, code: "BILLING", error: out.detail });
      return res.status(502).json({ success: false, code: out.code, language: lang });
    }
    const result = { success: true, data: { action: out.action, reply: out.reply } };
    if (out.action === "REPLY" && billed && !billed.skip) await settleToolExecution(executionId, result);
    return res.json(result);
  } catch (err: any) {
    if (billed && !billed.skip) await releaseToolExecution(executionId, "FAILED").catch(() => {});
    console.error("[voice] reply error:", err?.name, err?.code ?? "", err?.name === "Error" ? err?.message : "");
    return res.status(502).json({ success: false, code: "UNAVAILABLE" });
  }
}

