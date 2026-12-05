import { Router } from "express";
import { auth } from "@/middleware/authMiddleware.js";
import { createRateLimiter } from "@/utils/rateLimit.js";
import { KB_TYPES, type KbType } from "./knowledge.rules.js";
import { publishedByKey, searchKnowledge } from "./knowledge.service.js";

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
    try {
      return res.json({ success: true, data: await searchKnowledge({ query, types, lang, limit }) });
    } catch (err: any) {
      console.error("Knowledge search error:", err?.code ?? err?.name);
      return res.status(503).json({ success: false, error: "Knowledge search is not available right now" });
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
