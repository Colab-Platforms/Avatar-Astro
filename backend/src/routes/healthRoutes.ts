import { Router, type Request, type Response } from "express";
import prisma from "@root/prisma.js";
import { geocoderStatus } from "@/modules/gemstone/locations.js";

const router = Router();

// Liveness: answers as long as the process runs — no dependencies, never flaps.
router.get("/health", (_req: Request, res: Response) => {
  res.json({ success: true, message: "Server is running" });
});

// Readiness: can this instance actually do work? Checks the database with a bounded timeout, so
// an orchestrator/uptime monitor can tell "process up, DB unreachable" apart from healthy.
router.get("/ready", async (_req: Request, res: Response) => {
  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise((_, reject) => setTimeout(() => reject(new Error("database ping timed out")), 3_000).unref()),
    ]);
    res.json({ success: true, message: "Ready", geocoder: geocoderStatus() });
  } catch {
    res.status(503).json({ success: false, message: "Database unreachable" });
  }
});

export default router;
