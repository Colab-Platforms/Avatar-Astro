import type { Request, Response } from "express";
import prisma from "@root/prisma.js";
import { SHLOKAS, type Shloka } from "../guru/shlokaCatalog.js";
import { getExecutionId, releaseToolExecution, reserveToolExecution, settleToolExecution } from "../payment/toolBilling.service.js";
import { TOOL_KEYS } from "../payment/toolKeys.js";
import { ApiError } from "../../utils/ApiError.js";
import { groqChat } from "../../utils/groqChat.js";
import { requestLanguage } from "../../utils/responseLanguage.js";
import { searchKnowledge } from "../knowledge/knowledge.service.js";
import { answerShloka, parseShlokaRequest, type ShlokaDeps } from "./shloka.service.js";

/**
 * POST /api/inner-voice/shloka/reply
 * Server-side Sacred Shloka reflection: offers curated/published verses,
 * bills chat.shloka, verifies verse id and language, and returns full verse + reflection.
 */
export async function shlokaReply(req: Request, res: Response) {
  const language = requestLanguage(req);
  const parsed = parseShlokaRequest(req.body, language);
  if (typeof parsed === "string") return res.status(400).json({ success: false, error: parsed });

  const userId = req.user!.id;
  const executionId = getExecutionId(req);
  let billed: Awaited<ReturnType<typeof reserveToolExecution>> | null = null;
  try {
    billed = await reserveToolExecution(userId, TOOL_KEYS.CHAT_SHLOKA, executionId);
    if (billed.alreadySettled) return res.json(billed.execution!.resultPayload);
  } catch (err) {
    if (err instanceof ApiError) return res.status(err.statusCode).json({ success: false, code: "BILLING", error: err.message });
    throw err;
  }

  const deps: ShlokaDeps = {
    // Published verses of every book in the knowledge base, found by the situation (by meaning when search vectors exist).
    searchVerses: async (situation, scripture) => {
      const found = await searchKnowledge({ query: situation, types: ["PASSAGE"], lang: language, limit: 8, perBook: 8 });
      const wanted = scripture.toLowerCase();
      return found
        .filter((v) => v.originalText && v.meaning && (!wanted || v.source.title.toLowerCase().includes(wanted)))
        .map((v) => ({
          id: v.key,
          source: v.source.title,
          reference: v.citation ?? v.title,
          devanagari: v.originalText!,
          transliteration: v.transliteration ?? "",
          meaning: v.meaning,
          context: v.note ?? "",
          themes: [],
        }));
    },
    publishedVerses: async () => {
      const keys = SHLOKAS.map((s) => s.id);
      const rows = await prisma.kbEntry.findMany({
        where: { key: { in: keys }, status: "PUBLISHED" },
        select: { key: true, originalText: true, transliteration: true, meanings: true, note: true },
      });
      const map = new Map<string, Partial<Shloka>>();
      for (const r of rows) {
        const meanings = (r.meanings ?? {}) as Record<string, string>;
        const meaning = (language && meanings[language]) || meanings.en;
        map.set(r.key, {
          ...(r.originalText ? { devanagari: r.originalText } : {}),
          ...(r.transliteration ? { transliteration: r.transliteration } : {}),
          ...(meaning ? { meaning } : {}),
          ...(r.note ? { context: r.note } : {}),
        });
      }
      return map;
    },
    complete: (messages, maxTokens) => groqChat({ messages, maxTokens, temperature: 0.5, json: true }),
    reject: (reason) => void prisma.kbRejection.create({ data: { feature: "shloka", reason } }).catch(() => {}),
  };

  try {
    const out = await answerShloka(parsed, deps);
    if (!out.ok) {
      if (billed && !billed.skip) await releaseToolExecution(executionId, "FAILED").catch(() => {});
      return res.status(502).json({ success: false, code: out.code, language });
    }
    const result = { success: true, data: out.result };
    if (billed && !billed.skip) await settleToolExecution(executionId, result);
    return res.json(result);
  } catch (err: any) {
    if (billed && !billed.skip) await releaseToolExecution(executionId, "FAILED").catch(() => {});
    console.error("Shloka reply error:", err?.name ?? err?.message);
    return res.status(502).json({ success: false, code: "UNAVAILABLE" });
  }
}

