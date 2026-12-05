import { Router } from "express";
import { auth } from "@/middleware/authMiddleware.js";
import { createRateLimiter } from "@/utils/rateLimit.js";
import { KB_TYPES, type KbType } from "./knowledge.rules.js";
import { parseRejection } from "./knowledge.reports.js";
import { publishedByKey, searchKnowledge } from "./knowledge.service.js";
import prisma from "@root/prisma.js";

/** Signed-in retrieval of published knowledge. Mounted at /api/knowledge. */
export function createKnowledgeRouter(): Router {
  const router = Router();
  router.use(auth("USER"), createRateLimiter({ windowMs: 60_000, max: 60 }));

  router.post("/search", async (req, res) => {
    const query = typeof req.body?.query === "string" ? req.body.query.trim().slice(0, 1000) : "";
    if (!query) return res.status(400).json({ success: false, error: "query is required" });
    const types = Array.isArray(req.body?.types) ? (req.body.types.filter((t: KbType) => KB_TYPES.includes(t)) as KbType[]) : undefined;
    const lang = typeof req.body?.lang === "string" ? req.body.lang.slice(0, 2).toLowerCase() : undefined;
    const limit = Math.min(Math.max(Number(req.body?.limit) || 3, 1), 5);
    // Computed chart facts, e.g. "planet:saturn:house:7", select the astrology rules written for them.
    const factKeys = Array.isArray(req.body?.factKeys) ? (req.body.factKeys.filter((k: unknown) => typeof k === "string" && k.length <= 120).slice(0, 40) as string[]) : [];
    try {
      return res.json({ success: true, data: await searchKnowledge({ query, types, lang, limit, factKeys }) });
    } catch (err: any) {
      console.error("Knowledge search error:", err?.code ?? err?.name);
      return res.status(503).json({ success: false, error: "Knowledge search is not available right now" });
    }
  });

  router.post("/rejections", async (req, res) => {
    const data = parseRejection(req.body);
    if (!data) return res.status(400).json({ success: false, error: "feature and reason are required" });
    try {
      await prisma.kbRejection.create({ data });
      return res.json({ success: true, data: null });
    } catch (err: any) {
      console.error("Knowledge rejection log error:", err?.code ?? err?.name);
      return res.status(503).json({ success: false, error: "Could not record this" });
    }
  });

  router.get("/entries/:key", async (req, res) => {
    try {
      return res.json({ success: true, data: await publishedByKey(String(req.params.key).slice(0, 80)) });
    } catch (err: any) {
      console.error("Knowledge entry error:", err?.code ?? err?.name);
      return res.status(503).json({ success: false, error: "Knowledge entries are not available right now" });
    }
  });

  return router;
}
